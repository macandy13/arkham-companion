import { describe, expect, it } from 'vitest';
import {
  atLocation,
  attachedTo,
  blankAsset,
  blankEnemy,
  blankEvent,
  blankLocation,
  blankPlayerAsset,
  blankTreachery,
  boardView,
  cardCode,
  engagedWith,
  instanceId,
  investigatorId,
  isInPlay,
  newGame,
  PlayTable,
  threatAreaOf,
  trait,
  zoneKey,
  zoneOf,
  type Command,
  type GameState,
  type InstanceId,
} from './index';
import { answer, rejectionFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const study = instanceId('study');
const attic = instanceId('attic');
const parlor = instanceId('parlor');
const ghoul = instanceId('ghoul');
const location = blankLocation('location');
const hunterGhoul = blankEnemy('hunter_ghoul', { keywords: [{ name: 'hunter' }] });
const eliteHunter = blankEnemy('elite_hunter', {
  keywords: [{ name: 'hunter' }],
  traits: [trait('Elite')],
});
const plainGhoul = blankEnemy('plain_ghoul');
const eliteGhoul = blankEnemy('elite_ghoul', { traits: [trait('Elite')] });

/** Barricade: "Non-Elite enemies cannot move into attached location". */
const barricade = blankEvent('barricade', {
  restrictions: [{ cannot: 'enemiesMoveInto', of: 'host', exceptTraits: [trait('Elite')] }],
});
const barricadeOnHall: Command = { type: 'AttachPlayerCard', hostId: hall, code: barricade.code };

/** The only card attached to `hostId` in `state`. */
function onlyAttachmentOf(state: GameState, hostId: InstanceId): InstanceId {
  const [only, ...more] = state.order[zoneKey(attachedTo(hostId))] ?? [];
  if (only === undefined || more.length > 0) throw new Error(`one card is attached to ${hostId}`);
  return only;
}

describe('AttachPlayerCard', () => {
  it('attaches the player card to the location', () => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withCardData(barricade)
      .start();

    const after = stateAfter(context, state, barricadeOnHall);

    expect(after.cards[onlyAttachmentOf(after, hall)]).toMatchObject({
      code: 'barricade',
      faceUp: true,
    });
  });

  it('attaches a second card to the same location, each with its own restrictions', () => {
    const lockedOff = blankPlayerAsset('locked_off', {
      restrictions: [{ cannot: 'investigate', of: 'host' }],
    });
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withCardData(barricade)
      .withCardData(lockedOff)
      .start();

    const after = stateAfter(context, state, barricadeOnHall, {
      type: 'AttachPlayerCard',
      hostId: hall,
      code: lockedOff.code,
    });

    expect(boardView(context, after).location(hall)).toMatchObject({
      attachments: ['barricade', 'locked_off'],
      forbidden: ['investigate'],
    });
  });

  it.each([
    { name: 'a host out of play', hostId: ghoul, card: 'barricade', code: 'invalidAttachmentHost' },
    {
      name: 'a host that is no enemy or location',
      hostId: instanceId('curse'),
      card: 'barricade',
      code: 'invalidAttachmentHost',
    },
    { name: 'a card that is no player card', hostId: hall, card: 'curse', code: 'notAPlayerCard' },
    { name: 'a story asset', hostId: hall, card: 'story_asset', code: 'notAPlayerCard' },
    {
      name: 'a location for a card that attaches to an enemy',
      hostId: hall,
      card: 'cuffs',
      code: 'invalidAttachmentHost',
    },
  ])('refuses $name', ({ hostId, card, code }) => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withInvestigator(alice, { locationId: hall })
      .withCardData(barricade)
      .withCardData(blankAsset('story_asset'))
      .withCardData(blankPlayerAsset('cuffs', { attachesTo: 'enemy' }))
      .withCard(ghoul, plainGhoul, { kind: 'setAside' })
      .withCard(instanceId('curse'), blankTreachery('curse'), {
        kind: 'threatArea',
        investigatorId: alice,
      })
      .start();

    const rejection = rejectionFrom(context, state, {
      type: 'AttachPlayerCard',
      hostId,
      code: cardCode(card),
    });

    expect(rejection.code).toBe(code);
  });

  it('leaves play with its host', () => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withCard(ghoul, plainGhoul, atLocation(hall))
      .withCardData(barricade)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'AttachPlayerCard', hostId: ghoul, code: barricade.code },
      { type: 'DefeatEnemy', enemyId: ghoul },
    );

    expect(isInPlay(after, after.cards[onlyAttachmentOf(after, ghoul)]!)).toBe(false);
  });

  it('goes back to its owner, out of the game, once discarded', () => {
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withCardData(barricade)
      .start();
    const attached = stateAfter(context, state, barricadeOnHall);
    const id = onlyAttachmentOf(attached, hall);

    const after = stateAfter(context, attached, {
      type: 'MoveCard',
      cardId: id,
      to: { kind: 'encounterDiscard' },
    });

    expect(zoneOf(after, id)).toEqual({ kind: 'outOfGame' });
  });

  it('leaves a story asset to go to the encounter discard', () => {
    const lantern = instanceId('lantern');
    const { context, state } = newGame()
      .withLocation(hall, location)
      .withCard(lantern, blankAsset('lantern'), attachedTo(hall))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveCard',
      cardId: lantern,
      to: { kind: 'encounterDiscard' },
    });

    expect(zoneOf(after, lantern)).toEqual({ kind: 'encounterDiscard' });
  });
});

describe('a location closed to enemies (Barricade)', () => {
  /** study – hall – attic in a row: the hunter at the study, Alice in the attic past the hall. */
  const row = newGame()
    .withLocation(study, location)
    .withLocation(hall, location)
    .withLocation(attic, location)
    .withConnection(study, hall)
    .withConnection(hall, attic)
    .withInvestigator(alice, { locationId: attic })
    .withCardData(barricade);

  it.each([
    { name: 'keeps a hunter out, so it stays', enemy: hunterGhoul, zone: atLocation(study) },
    { name: 'lets an Elite hunter in', enemy: eliteHunter, zone: atLocation(hall) },
  ])('$name', ({ enemy, zone }) => {
    const { context, state } = row.withCard(ghoul, enemy, atLocation(study)).start();

    const after = stateAfter(context, state, barricadeOnHall, { type: 'MoveHunters' });

    expect(zoneOf(after, ghoul)).toEqual(zone);
  });

  it('sends a hunter along the other equally short way, round the hall', () => {
    // study – hall – attic and study – parlor – attic: two ways of two steps to Alice.
    const { context, state } = row
      .withLocation(parlor, location)
      .withConnection(study, parlor)
      .withConnection(parlor, attic)
      .withCard(ghoul, hunterGhoul, atLocation(study))
      .start();

    const after = stateAfter(context, state, barricadeOnHall, { type: 'MoveHunters' });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(parlor));
  });

  it('keeps a hunter out on its way to the investigator the players chose', () => {
    // Alice two steps away through the hall or the parlor, Bob two steps away through the shed.
    const shed = instanceId('shed');
    const garden = instanceId('garden');
    const { context, state } = row
      .withLocation(parlor, location)
      .withLocation(shed, location)
      .withLocation(garden, location)
      .withConnection(study, parlor)
      .withConnection(parlor, attic)
      .withConnection(study, shed)
      .withConnection(shed, garden)
      .withInvestigator(bob, { locationId: garden })
      .withCard(ghoul, hunterGhoul, atLocation(study))
      .start();
    const asked = stateAfter(context, state, barricadeOnHall, { type: 'MoveHunters' });

    const after = stateAfter(context, asked, answer(`move:${ghoul}:investigator`, alice));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(parlor));
  });

  it('sends an elusive enemy to the other connecting location, though Bob is there', () => {
    // The study connects to the empty hall, barricaded, and to the parlor, where Bob is.
    const bat = instanceId('bat');
    const elusiveBat = blankEnemy('bat', { keywords: [{ name: 'elusive' }] });
    const { context, state } = newGame()
      .withLocation(study, location)
      .withLocation(hall, location)
      .withLocation(parlor, location)
      .withConnection(study, hall)
      .withConnection(study, parlor)
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: parlor })
      .withCardData(barricade)
      .withCard(bat, elusiveBat, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, barricadeOnHall, {
      type: 'RetreatEnemy',
      enemyId: bat,
    });

    expect(zoneOf(after, bat)).toEqual(atLocation(parlor));
  });

  it('lets the hunter in again once Barricade is discarded', () => {
    const { context, state } = row.withCard(ghoul, hunterGhoul, atLocation(study)).start();
    const barricaded = stateAfter(context, state, barricadeOnHall);

    const after = stateAfter(
      context,
      barricaded,
      {
        type: 'MoveCard',
        cardId: onlyAttachmentOf(barricaded, hall),
        to: { kind: 'encounterDiscard' },
      },
      { type: 'MoveHunters' },
    );

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
  });

  it.each<{ name: string; command: Command }>([
    { name: 'moving it there', command: { type: 'MoveEnemy', enemyId: ghoul, to: hall } },
    {
      name: 'moving it towards Alice',
      command: { type: 'MoveEnemy', enemyId: ghoul, toward: attic },
    },
  ])('keeps a card effect from $name', ({ command }) => {
    const { context, state } = row.withCard(ghoul, plainGhoul, atLocation(study)).start();

    const after = stateAfter(context, state, barricadeOnHall, command);

    expect(zoneOf(after, ghoul)).toEqual(atLocation(study));
  });

  describe('when Alice moves in from the study, engaged with the ghoul', () => {
    /** study – hall, Alice at the study; the ghoul engaged with her is added by each test. */
    const engaged = newGame()
      .withLocation(study, location)
      .withLocation(hall, location)
      .withConnection(study, hall)
      .withInvestigator(alice, { locationId: study })
      .withCardData(barricade);
    const aliceIntoHall: Command = { type: 'MoveInvestigator', investigatorId: alice, to: hall };

    it.each([
      { name: 'leaves a non-Elite ghoul behind', enemy: plainGhoul, zone: atLocation(study) },
      { name: 'takes an Elite ghoul along', enemy: eliteGhoul, zone: engagedWith(alice) },
    ])('$name', ({ enemy, zone }) => {
      const { context, state } = engaged.withCard(ghoul, enemy, engagedWith(alice)).start();

      const after = stateAfter(context, state, barricadeOnHall, aliceIntoHall);

      expect(zoneOf(after, ghoul)).toEqual(zone);
    });

    it('takes the ghoul along when an encounter card forbids Alice to disengage (Entombed)', () => {
      const entombed = blankTreachery('entombed', {
        restrictions: [{ cannot: ['disengage'], what: 'self', of: 'threatArea' }],
      });
      const { context, state } = engaged
        .withCard(ghoul, plainGhoul, engagedWith(alice))
        .withCard(instanceId('entombed'), entombed, threatAreaOf(alice))
        .start();

      const after = stateAfter(context, state, barricadeOnHall, aliceIntoHall);

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
    });

    it('has the ghoul left behind engage Bob, still at the study', () => {
      const { context, state } = engaged
        .withInvestigator(bob, { locationId: study })
        .withCard(ghoul, plainGhoul, engagedWith(alice))
        .start();

      const after = stateAfter(context, state, barricadeOnHall, aliceIntoHall);

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
    });
  });
});

describe('BoardView of an attached player card', () => {
  it('lists it with the attachments of the location, none on another', () => {
    const table = PlayTable.start(
      newGame().withLocation(hall, location).withLocation(study, location).withCardData(barricade),
    );

    table.play(barricadeOnHall);

    expect(table.board.location(hall).attachments).toEqual(['barricade']);
    expect(table.board.location(study).attachments).toBeUndefined();
  });
});
