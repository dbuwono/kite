#![cfg(test)]

use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token, Address, Env,
};

use crate::{Error, Kite, KiteClient, Record, State};

const STAKE: i128 = 20_000_000;
const WINDOW: u64 = 48 * 3600;
const GOAL: u32 = 2;

struct World<'a> {
    env: Env,
    kite: KiteClient<'a>,
    token: token::Client<'a>,
    a: Address,
    b: Address,
}

fn world<'a>() -> World<'a> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000_000);
    let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token = token::Client::new(&env, &asset.address());
    let mint = token::StellarAssetClient::new(&env, &asset.address());
    let (a, b) = (Address::generate(&env), Address::generate(&env));
    mint.mint(&a, &(STAKE * 5));
    mint.mint(&b, &(STAKE * 5));
    let id = env.register(Kite, (asset.address(), STAKE, WINDOW, GOAL));
    World { kite: KiteClient::new(&env, &id), env, token, a, b }
}

fn opened(w: &World) -> u64 {
    let id = w.kite.open(&w.a, &w.b);
    w.kite.join(&id);
    id
}

fn turn(w: &World, id: u64, who: &Address) -> u32 {
    let m = w.kite.get_match(&id);
    if *who == m.a {
        m.replies_a
    } else {
        m.replies_b
    }
}

fn reply(w: &World, id: u64, who: &Address) {
    w.kite.reply(&id, who, &turn(w, id, who));
}

fn try_reply(w: &World, id: u64, who: &Address) -> Result<Result<(), soroban_sdk::ConversionError>, Result<Error, soroban_sdk::InvokeError>> {
    w.kite.try_reply(&id, who, &turn(w, id, who))
}

fn collect(w: &World) {
    for who in [&w.a, &w.b] {
        if w.kite.owed(who) > 0 {
            w.kite.withdraw(who);
        }
    }
}

fn later(w: &World, seconds: u64) {
    w.env.ledger().set_timestamp(w.env.ledger().timestamp() + seconds);
}

#[test]
fn both_stakes_are_held_once_both_joined() {
    let w = world();
    let id = opened(&w);
    assert_eq!(w.token.balance(&w.kite.address), STAKE * 2);
    assert_eq!(w.token.balance(&w.a), STAKE * 4);
    assert_eq!(w.token.balance(&w.b), STAKE * 4);
    let m = w.kite.get_match(&id);
    assert_eq!(m.state, State::Open);
    assert!(!m.turn_a);
}

#[test]
fn joining_twice_takes_no_second_stake() {
    let w = world();
    let id = opened(&w);
    assert_eq!(w.kite.try_join(&id), Err(Ok(Error::NotWaiting)));
    assert_eq!(w.token.balance(&w.b), STAKE * 4);
}

#[test]
fn replies_to_the_goal_return_both_stakes() {
    let w = world();
    let id = opened(&w);
    for _ in 0..GOAL {
        reply(&w, id, &w.b);
        reply(&w, id, &w.a);
    }
    assert_eq!(w.kite.get_match(&id).state, State::Returned);
    collect(&w);
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
    assert_eq!(w.token.balance(&w.b), STAKE * 5);
    assert_eq!(w.token.balance(&w.kite.address), 0);
    assert_eq!(w.kite.record(&w.a), Record { kept_going: 1, goodbyes: 0, vanished: 0, chats: 1 });
    assert_eq!(w.kite.record(&w.b), Record { kept_going: 1, goodbyes: 0, vanished: 0, chats: 1 });
}

#[test]
fn a_reply_restarts_the_clock_for_the_other_side() {
    let w = world();
    let id = opened(&w);
    later(&w, WINDOW - 1);
    reply(&w, id, &w.b);
    later(&w, WINDOW - 1);
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::ClockStillRunning)));
    assert_eq!(try_reply(&w, id, &w.b), Err(Ok(Error::NotYourTurn)));
}

#[test]
fn silence_pays_both_stakes_to_the_side_left_waiting() {
    let w = world();
    let id = opened(&w);
    reply(&w, id, &w.b);
    later(&w, WINDOW + 1);
    assert_eq!(try_reply(&w, id, &w.a), Err(Ok(Error::TooLate)));
    w.kite.claim(&id);
    assert_eq!(w.kite.get_match(&id).state, State::Forfeited);
    collect(&w);
    assert_eq!(w.token.balance(&w.a), STAKE * 4);
    assert_eq!(w.token.balance(&w.b), STAKE * 6);
    assert_eq!(w.token.balance(&w.kite.address), 0);
    assert_eq!(w.kite.record(&w.a), Record { kept_going: 0, goodbyes: 0, vanished: 1, chats: 1 });
    assert_eq!(w.kite.record(&w.b), Record { kept_going: 0, goodbyes: 0, vanished: 0, chats: 1 });
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::NotOpen)));
}

#[test]
fn a_goodbye_returns_both_stakes() {
    let w = world();
    let id = opened(&w);
    w.kite.goodbye(&id, &w.a);
    assert_eq!(w.token.balance(&w.kite.address), STAKE * 2);
    assert_eq!((w.kite.owed(&w.a), w.kite.owed(&w.b)), (STAKE, STAKE));
    collect(&w);
    assert_eq!(w.kite.try_withdraw(&w.a), Err(Ok(Error::NothingOwed)));
    assert_eq!(w.kite.get_match(&id).state, State::Ended);
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
    assert_eq!(w.token.balance(&w.b), STAKE * 5);
    assert_eq!(w.kite.record(&w.a), Record { kept_going: 0, goodbyes: 1, vanished: 0, chats: 1 });
    assert_eq!(w.kite.record(&w.b), Record { kept_going: 0, goodbyes: 0, vanished: 0, chats: 1 });
    assert_eq!(w.kite.try_goodbye(&id, &w.b), Err(Ok(Error::NotOpen)));
}

#[test]
fn a_goodbye_from_the_second_person_marks_both_records() {
    let w = world();
    let id = opened(&w);
    w.kite.goodbye(&id, &w.b);
    assert_eq!(w.kite.record(&w.b), Record { kept_going: 0, goodbyes: 1, vanished: 0, chats: 1 });
    assert_eq!(w.kite.record(&w.a), Record { kept_going: 0, goodbyes: 0, vanished: 0, chats: 1 });
}

#[test]
fn the_side_on_the_clock_cannot_escape_with_a_late_goodbye() {
    let w = world();
    let id = opened(&w);
    later(&w, WINDOW + 1);
    assert_eq!(w.kite.try_goodbye(&id, &w.b), Err(Ok(Error::TooLate)));
    w.kite.goodbye(&id, &w.a);
    collect(&w);
    assert_eq!(w.token.balance(&w.b), STAKE * 5);
}

#[test]
fn an_unanswered_invitation_returns_the_first_stake() {
    let w = world();
    let id = w.kite.open(&w.a, &w.b);
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::ClockStillRunning)));
    later(&w, WINDOW + 1);
    assert_eq!(w.kite.try_join(&id), Err(Ok(Error::TooLate)));
    w.kite.claim(&id);
    assert_eq!(w.kite.get_match(&id).state, State::Expired);
    collect(&w);
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
    // Nobody joined, so it was never a chat and marks neither record.
    assert_eq!((w.kite.record(&w.a), w.kite.record(&w.b)), (Record::default(), Record::default()));
}

#[test]
fn a_stranger_cannot_act_in_a_match() {
    let w = world();
    let id = opened(&w);
    let stranger = Address::generate(&w.env);
    assert_eq!(try_reply(&w, id, &stranger), Err(Ok(Error::NotInThisMatch)));
    assert_eq!(w.kite.try_goodbye(&id, &stranger), Err(Ok(Error::NotInThisMatch)));
    assert_eq!(w.kite.try_open(&w.a, &w.a), Err(Ok(Error::SamePerson)));
}

#[test]
fn the_exact_deadline_is_still_in_time() {
    let w = world();
    let id = opened(&w);
    later(&w, WINDOW);
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::ClockStillRunning)));
    reply(&w, id, &w.b);
    assert!(w.kite.get_match(&id).turn_a);
}

#[test]
fn nobody_can_reply_or_say_goodbye_for_someone_else() {
    let w = world();
    let id = opened(&w);
    w.env.set_auths(&[]);
    assert!(try_reply(&w, id, &w.b).is_err());
    assert!(w.kite.try_goodbye(&id, &w.a).is_err());
    assert_eq!(w.kite.get_match(&id).state, State::Open);
}

#[test]
fn an_approval_for_an_earlier_turn_is_refused() {
    let w = world();
    let id = opened(&w);
    reply(&w, id, &w.b);
    reply(&w, id, &w.a);
    assert_eq!(w.kite.try_reply(&id, &w.b, &0), Err(Ok(Error::StaleReply)));
    assert_eq!(w.kite.try_reply(&id, &w.b, &1), Ok(Ok(())));
}

#[test]
fn what_is_owed_adds_up_and_never_touches_open_stakes() {
    let w = world();
    for _ in 0..2 {
        let id = opened(&w);
        w.kite.goodbye(&id, &w.a);
    }
    opened(&w);
    assert_eq!((w.kite.owed(&w.a), w.kite.owed(&w.b)), (STAKE * 2, STAKE * 2));
    collect(&w);
    assert_eq!(w.token.balance(&w.kite.address), STAKE * 2);
    assert_eq!(w.kite.owed(&w.a), 0);
}

mod blocked_recipient {
    extern crate std;
    use super::*;
    use soroban_sdk::xdr;
    use std::rc::Rc;

    fn account(who: &Address) -> xdr::AccountId {
        match who.try_into().unwrap() {
            xdr::ScAddress::Account(id) => id,
            _ => panic!("not an account"),
        }
    }

    fn trustline(env: &Env, who: &Address, issuer: &Address, balance: i64, limit: i64) {
        let asset = xdr::TrustLineAsset::CreditAlphanum4(xdr::AlphaNum4 {
            asset_code: xdr::AssetCode4([b'a', b'a', b'a', 0]),
            issuer: account(issuer),
        });
        let key = xdr::LedgerKey::Trustline(xdr::LedgerKeyTrustLine { account_id: account(who), asset: asset.clone() });
        let entry = xdr::LedgerEntry {
            last_modified_ledger_seq: 0,
            ext: xdr::LedgerEntryExt::V0,
            data: xdr::LedgerEntryData::Trustline(xdr::TrustLineEntry {
                account_id: account(who),
                asset,
                balance,
                limit,
                flags: 1,
                ext: xdr::TrustLineEntryExt::V0,
            }),
        };
        env.host().add_ledger_entry(&Rc::new(key), &Rc::new(entry), None).unwrap();
    }

    #[test]
    fn a_blocked_recipient_only_blocks_their_own_payout() {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(1_000_000);
        let asset = env.register_stellar_asset_contract_v2(Address::generate(&env));
        let issuer = asset.issuer().address();
        let a = Address::from_str(&env, "GD7ZPJJPEEOQGPN34KBRSLE5SD24XWCILQLN5PT4KSJTLMWCPQ7Y2W2N");
        let b = Address::from_str(&env, "GAQT6ZE36EBUYWGXLO7ZSULMBGTZ27OAUJRUZLUQE6FQAMG7OTIZ55IC");
        trustline(&env, &a, &issuer, STAKE as i64, i64::MAX);
        trustline(&env, &b, &issuer, STAKE as i64, i64::MAX);
        let id = env.register(Kite, (asset.address(), STAKE, WINDOW, GOAL));
        let w = World { kite: KiteClient::new(&env, &id), token: token::Client::new(&env, &asset.address()), env, a, b };
        let id = opened(&w);

        trustline(&w.env, &w.b, &issuer, 0, 1);
        for _ in 0..GOAL {
            reply(&w, id, &w.b);
            reply(&w, id, &w.a);
        }
        assert_eq!(w.kite.get_match(&id).state, State::Returned);
        assert_eq!(w.kite.record(&w.a).vanished, 0);
        assert_eq!(w.kite.withdraw(&w.a), STAKE);
        assert_eq!(w.token.balance(&w.a), STAKE);

        assert!(w.kite.try_withdraw(&w.b).is_err());
        assert_eq!(w.kite.owed(&w.b), STAKE);

        trustline(&w.env, &w.b, &issuer, 0, i64::MAX);
        assert_eq!(w.kite.withdraw(&w.b), STAKE);
        assert_eq!(w.kite.try_withdraw(&w.b), Err(Ok(Error::NothingOwed)));
        assert_eq!(w.token.balance(&w.b), STAKE);
        assert_eq!(w.token.balance(&w.kite.address), 0);
    }
}
