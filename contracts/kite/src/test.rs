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
fn replies_to_the_goal_return_both_stakes() {
    let w = world();
    let id = opened(&w);
    for _ in 0..GOAL {
        w.kite.reply(&id, &w.b);
        w.kite.reply(&id, &w.a);
    }
    assert_eq!(w.kite.get_match(&id).state, State::Returned);
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
    assert_eq!(w.token.balance(&w.b), STAKE * 5);
    assert_eq!(w.token.balance(&w.kite.address), 0);
    assert_eq!(w.kite.record(&w.a), Record { kept_going: 1, goodbyes: 0, vanished: 0 });
}

#[test]
fn a_reply_restarts_the_clock_for_the_other_side() {
    let w = world();
    let id = opened(&w);
    later(&w, WINDOW - 1);
    w.kite.reply(&id, &w.b);
    later(&w, WINDOW - 1);
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::ClockStillRunning)));
    assert_eq!(w.kite.try_reply(&id, &w.b), Err(Ok(Error::NotYourTurn)));
}

#[test]
fn silence_pays_both_stakes_to_the_side_left_waiting() {
    let w = world();
    let id = opened(&w);
    w.kite.reply(&id, &w.b);
    later(&w, WINDOW + 1);
    assert_eq!(w.kite.try_reply(&id, &w.a), Err(Ok(Error::TooLate)));
    w.kite.claim(&id);
    assert_eq!(w.kite.get_match(&id).state, State::Forfeited);
    assert_eq!(w.token.balance(&w.a), STAKE * 4);
    assert_eq!(w.token.balance(&w.b), STAKE * 6);
    assert_eq!(w.token.balance(&w.kite.address), 0);
    assert_eq!(w.kite.record(&w.a).vanished, 1);
    assert_eq!(w.kite.record(&w.b).vanished, 0);
    assert_eq!(w.kite.try_claim(&id), Err(Ok(Error::NotOpen)));
}

#[test]
fn a_goodbye_returns_both_stakes() {
    let w = world();
    let id = opened(&w);
    w.kite.goodbye(&id, &w.a);
    assert_eq!(w.kite.get_match(&id).state, State::Ended);
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
    assert_eq!(w.token.balance(&w.b), STAKE * 5);
    assert_eq!(w.kite.record(&w.a).goodbyes, 1);
    assert_eq!(w.kite.record(&w.b).goodbyes, 0);
    assert_eq!(w.kite.try_goodbye(&id, &w.b), Err(Ok(Error::NotOpen)));
}

#[test]
fn the_side_on_the_clock_cannot_escape_with_a_late_goodbye() {
    let w = world();
    let id = opened(&w);
    later(&w, WINDOW + 1);
    assert_eq!(w.kite.try_goodbye(&id, &w.b), Err(Ok(Error::TooLate)));
    w.kite.goodbye(&id, &w.a);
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
    assert_eq!(w.token.balance(&w.a), STAKE * 5);
}

#[test]
fn a_stranger_cannot_act_in_a_match() {
    let w = world();
    let id = opened(&w);
    let stranger = Address::generate(&w.env);
    assert_eq!(w.kite.try_reply(&id, &stranger), Err(Ok(Error::NotInThisMatch)));
    assert_eq!(w.kite.try_goodbye(&id, &stranger), Err(Ok(Error::NotInThisMatch)));
    assert_eq!(w.kite.try_open(&w.a, &w.a), Err(Ok(Error::SamePerson)));
}
