#![no_std]
//! The Kite stake rule. The contract keeps nothing for itself.

use soroban_sdk::{contract, contracterror, contractimpl, contracttype, token, Address, Env};

mod test;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NoSuchMatch = 1,
    NotOpen = 2,
    NotYourTurn = 3,
    TooLate = 4,
    NotInThisMatch = 5,
    ClockStillRunning = 6,
    SamePerson = 7,
    BadConfig = 8,
    NotWaiting = 9,
    StaleReply = 10,
    NothingOwed = 11,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub token: Address,
    pub stake: i128,
    /// Seconds a side has to reply, and seconds the second person has to join.
    pub window: u64,
    /// Replies each side needs before both stakes return on their own.
    pub goal: u32,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
pub enum State {
    /// The first stake is in; the second person has not joined yet.
    Waiting,
    Open,
    /// Both reached the goal. Both stakes returned.
    Returned,
    /// Someone said goodbye. Both stakes returned.
    Ended,
    /// The side on the clock stayed silent. Both stakes went to the other side.
    Forfeited,
    /// Nobody joined in time. The first stake returned.
    Expired,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Match {
    pub a: Address,
    pub b: Address,
    pub state: State,
    /// True while the clock waits for `a`, false while it waits for `b`.
    pub turn_a: bool,
    pub deadline: u64,
    pub replies_a: u32,
    pub replies_b: u32,
}

/// What a profile shows. Only this contract writes it.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Record {
    pub kept_going: u32,
    pub goodbyes: u32,
    pub vanished: u32,
    /// Joined matches that closed, whoever closed them. The three above count only what this person did.
    pub chats: u32,
}

#[contracttype]
enum Key {
    Config,
    NextId,
    Match(u64),
    Record(Address),
    Owed(Address),
}

// Roughly 30 and 60 days of 5-second ledgers: long enough that an open match cannot be archived mid-chat.
const TTL_THRESHOLD: u32 = 518_400;
const TTL_EXTEND_TO: u32 = 1_036_800;

#[contract]
pub struct Kite;

#[contractimpl]
impl Kite {
    pub fn __constructor(env: Env, token: Address, stake: i128, window: u64, goal: u32) -> Result<(), Error> {
        if stake <= 0 || window == 0 || goal == 0 {
            return Err(Error::BadConfig);
        }
        env.storage().instance().set(&Key::Config, &Config { token, stake, window, goal });
        Ok(())
    }

    /// `a` puts in the first stake for a match with `b`. Returns the match id.
    pub fn open(env: Env, a: Address, b: Address) -> Result<u64, Error> {
        a.require_auth();
        if a == b {
            return Err(Error::SamePerson);
        }
        let config = config(&env);
        take_stake(&env, &config, &a);

        let id: u64 = env.storage().instance().get(&Key::NextId).unwrap_or(0);
        env.storage().instance().set(&Key::NextId, &(id + 1));
        let m = Match {
            a,
            b,
            state: State::Waiting,
            turn_a: false,
            deadline: env.ledger().timestamp() + config.window,
            replies_a: 0,
            replies_b: 0,
        };
        save(&env, id, &m);
        Ok(id)
    }

    /// `b` puts in the second stake. The clock starts on `b`, who is the one present.
    pub fn join(env: Env, id: u64) -> Result<(), Error> {
        let mut m = load(&env, id)?;
        if m.state != State::Waiting {
            return Err(Error::NotWaiting);
        }
        if env.ledger().timestamp() > m.deadline {
            return Err(Error::TooLate);
        }
        m.b.require_auth();
        let config = config(&env);
        take_stake(&env, &config, &m.b);
        m.state = State::Open;
        m.turn_a = false;
        m.deadline = env.ledger().timestamp() + config.window;
        save(&env, id, &m);
        Ok(())
    }

    /// The side on the clock replied. The clock restarts for the other side.
    pub fn reply(env: Env, id: u64, who: Address, turn: u32) -> Result<(), Error> {
        who.require_auth();
        let mut m = load(&env, id)?;
        if m.state != State::Open {
            return Err(Error::NotOpen);
        }
        let is_a = side(&m, &who)?;
        // An approval that never landed must not be usable on a later turn.
        if turn != if is_a { m.replies_a } else { m.replies_b } {
            return Err(Error::StaleReply);
        }
        if is_a != m.turn_a {
            return Err(Error::NotYourTurn);
        }
        if env.ledger().timestamp() > m.deadline {
            return Err(Error::TooLate);
        }
        let config = config(&env);
        if is_a {
            m.replies_a += 1;
        } else {
            m.replies_b += 1;
        }
        m.turn_a = !m.turn_a;
        m.deadline = env.ledger().timestamp() + config.window;

        if m.replies_a >= config.goal && m.replies_b >= config.goal {
            m.state = State::Returned;
            pay(&env, &m.a, config.stake);
            pay(&env, &m.b, config.stake);
            for who in [&m.a, &m.b] {
                bump(&env, who, |r| {
                    r.kept_going += 1;
                    r.chats += 1;
                });
            }
        }
        save(&env, id, &m);
        Ok(())
    }

    /// Either side ends the match. Both stakes return. The side on the clock can only do this in time.
    pub fn goodbye(env: Env, id: u64, who: Address) -> Result<(), Error> {
        who.require_auth();
        let mut m = load(&env, id)?;
        if m.state != State::Open {
            return Err(Error::NotOpen);
        }
        let is_a = side(&m, &who)?;
        if is_a == m.turn_a && env.ledger().timestamp() > m.deadline {
            return Err(Error::TooLate);
        }
        let config = config(&env);
        m.state = State::Ended;
        pay(&env, &m.a, config.stake);
        pay(&env, &m.b, config.stake);
        bump(&env, &who, |r| {
            r.goodbyes += 1;
            r.chats += 1;
        });
        bump(&env, if is_a { &m.b } else { &m.a }, |r| r.chats += 1);
        save(&env, id, &m);
        Ok(())
    }

    /// Settle a match whose clock ran out. Anyone may call it; the money can only go where the rule says.
    pub fn claim(env: Env, id: u64) -> Result<(), Error> {
        let mut m = load(&env, id)?;
        if env.ledger().timestamp() <= m.deadline {
            return Err(Error::ClockStillRunning);
        }
        let config = config(&env);
        match m.state {
            State::Waiting => {
                m.state = State::Expired;
                pay(&env, &m.a, config.stake);
            }
            State::Open => {
                m.state = State::Forfeited;
                let (silent, waiting) = if m.turn_a { (&m.a, &m.b) } else { (&m.b, &m.a) };
                pay(&env, waiting, config.stake * 2);
                bump(&env, silent, |r| {
                    r.vanished += 1;
                    r.chats += 1;
                });
                bump(&env, waiting, |r| r.chats += 1);
            }
            _ => return Err(Error::NotOpen),
        }
        save(&env, id, &m);
        Ok(())
    }

    /// Sends `who` what the contract owes them. Anyone may call it; the money only goes to `who`.
    pub fn withdraw(env: Env, who: Address) -> Result<i128, Error> {
        let key = Key::Owed(who.clone());
        let owed: i128 = env.storage().persistent().get(&key).unwrap_or(0);
        if owed <= 0 {
            return Err(Error::NothingOwed);
        }
        // Kept at zero, not removed: a vanishing entry would make someone else's next credit cost more than simulated.
        env.storage().persistent().set(&key, &0i128);
        token::Client::new(&env, &config(&env).token).transfer(&env.current_contract_address(), &who, &owed);
        Ok(owed)
    }

    pub fn owed(env: Env, who: Address) -> i128 {
        env.storage().persistent().get(&Key::Owed(who)).unwrap_or(0)
    }

    pub fn get_match(env: Env, id: u64) -> Result<Match, Error> {
        load(&env, id)
    }

    pub fn record(env: Env, who: Address) -> Record {
        env.storage().persistent().get(&Key::Record(who)).unwrap_or_default()
    }

    pub fn config(env: Env) -> Config {
        config(&env)
    }
}

fn config(env: &Env) -> Config {
    env.storage().instance().get(&Key::Config).unwrap()
}

fn load(env: &Env, id: u64) -> Result<Match, Error> {
    env.storage().persistent().get(&Key::Match(id)).ok_or(Error::NoSuchMatch)
}

fn save(env: &Env, id: u64, m: &Match) {
    let key = Key::Match(id);
    env.storage().persistent().set(&key, m);
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
    env.storage().instance().extend_ttl(TTL_THRESHOLD, TTL_EXTEND_TO);
}

/// True for `a`, false for `b`.
fn side(m: &Match, who: &Address) -> Result<bool, Error> {
    if *who == m.a {
        Ok(true)
    } else if *who == m.b {
        Ok(false)
    } else {
        Err(Error::NotInThisMatch)
    }
}

fn take_stake(env: &Env, config: &Config, from: &Address) {
    token::Client::new(env, &config.token).transfer(from, &env.current_contract_address(), &config.stake);
}

// Closing a match never sends money: a recipient who makes their own transfer fail would undo the other payout.
fn pay(env: &Env, to: &Address, amount: i128) {
    let key = Key::Owed(to.clone());
    let owed: i128 = env.storage().persistent().get(&key).unwrap_or(0);
    env.storage().persistent().set(&key, &(owed + amount));
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}

fn bump(env: &Env, who: &Address, change: impl FnOnce(&mut Record)) {
    let key = Key::Record(who.clone());
    let mut record: Record = env.storage().persistent().get(&key).unwrap_or_default();
    change(&mut record);
    env.storage().persistent().set(&key, &record);
    env.storage().persistent().extend_ttl(&key, TTL_THRESHOLD, TTL_EXTEND_TO);
}
