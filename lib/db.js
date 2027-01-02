// The tables. Each later change is added to the end of the list, never edited in place.
import { db, tx, version, setVersion } from '#platform';
import { seed, seedFaces, seedExtras, seedPics, seedNotices } from '../seed/seed.js';
import { shirtOf } from './shirts.js';
const STEPS = [() => {
  db.exec(`
  CREATE TABLE teams(id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, ages TEXT NOT NULL, image TEXT NOT NULL, face TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', coach TEXT NOT NULL DEFAULT '', ground TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL) STRICT;
  CREATE TABLE clubs(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, crest TEXT NOT NULL, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE players(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), first TEXT NOT NULL, last TEXT NOT NULL DEFAULT '', number INTEGER, position TEXT NOT NULL DEFAULT '', captain INTEGER NOT NULL DEFAULT 0, visible INTEGER NOT NULL DEFAULT 0, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE staff(id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', cutout TEXT NOT NULL DEFAULT '', area TEXT NOT NULL DEFAULT 'management' CHECK(area IN ('founder','coach','management')), bio TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE matches(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), club_id INTEGER NOT NULL REFERENCES clubs(id), kickoff TEXT NOT NULL, home INTEGER NOT NULL DEFAULT 1, venue TEXT NOT NULL DEFAULT '', jofa INTEGER, theirs INTEGER, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE lineup(match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE, name TEXT NOT NULL, shirt TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL) STRICT;
  CREATE TABLE sessions(id INTEGER PRIMARY KEY, title TEXT NOT NULL, weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7), start TEXT NOT NULL, minutes INTEGER NOT NULL, place TEXT NOT NULL DEFAULT '', sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE news(id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, tag TEXT NOT NULL, intro TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', facts TEXT NOT NULL DEFAULT '[]', was TEXT NOT NULL DEFAULT '', image TEXT NOT NULL, cutout TEXT NOT NULL, score TEXT NOT NULL DEFAULT '', published TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1, lead INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE clips(id INTEGER PRIMARY KEY, title TEXT NOT NULL, file TEXT NOT NULL, cover TEXT NOT NULL, youtube TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE photos(id INTEGER PRIMARY KEY, file TEXT NOT NULL, alt TEXT NOT NULL, wide INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE partners(id INTEGER PRIMARY KEY, name TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE entries(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, team_id INTEGER REFERENCES teams(id), sent TEXT NOT NULL, once TEXT NOT NULL UNIQUE, status TEXT NOT NULL DEFAULT 'new', box BLOB NOT NULL) STRICT;
  CREATE INDEX by_sent ON entries(sent);
  CREATE INDEX by_kickoff ON matches(kickoff);`);
  seed(db);
}, () => db.exec(`
  CREATE TABLE admins(id INTEGER PRIMARY KEY, name TEXT NOT NULL, login TEXT NOT NULL UNIQUE, main INTEGER NOT NULL DEFAULT 0, perms TEXT NOT NULL DEFAULT '[]', active INTEGER NOT NULL DEFAULT 1, salt BLOB, hash BLOB, totp BLOB, totp_last INTEGER NOT NULL DEFAULT 0, backup TEXT NOT NULL DEFAULT '[]', tries INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, invite TEXT, invite_until INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL) STRICT;
  CREATE TABLE logins(token_hash TEXT PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, stage TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL, strong INTEGER NOT NULL DEFAULT 0, agent TEXT NOT NULL DEFAULT '', pending BLOB) STRICT;
  CREATE TABLE changes(id INTEGER PRIMARY KEY, at TEXT NOT NULL, admin_id INTEGER, who TEXT NOT NULL, area TEXT NOT NULL, what TEXT NOT NULL, tbl TEXT NOT NULL DEFAULT '', row_id INTEGER, before TEXT, after TEXT, undone INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE INDEX by_change ON changes(at); CREATE INDEX by_row ON changes(tbl, row_id);
  CREATE TABLE uploads(name TEXT PRIMARY KEY, admin_id INTEGER, at TEXT NOT NULL) STRICT;
  CREATE TABLE cancels(id INTEGER PRIMARY KEY, session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE, day TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', UNIQUE(session_id, day)) STRICT;
  CREATE TABLE details(id INTEGER PRIMARY KEY CHECK(id=1), phone TEXT NOT NULL, phone2 TEXT NOT NULL DEFAULT '', whatsapp TEXT NOT NULL DEFAULT '', email TEXT NOT NULL) STRICT;
  INSERT INTO details(id, phone, phone2, email) VALUES(1, '+234 813 841 9571', '+234 808 505 4786', 'Info@johnnyfootballacademy.com');
  ALTER TABLE lineup ADD COLUMN player_id INTEGER;`), () => {
  // Pictures for the line-up image, and when each was last used so the next image shows someone else.
  db.exec(`CREATE TABLE faces(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), file TEXT NOT NULL) STRICT;
  CREATE TABLE face_uses(file TEXT PRIMARY KEY, at INTEGER NOT NULL) STRICT;`);
  // Every number has its own shirt now, so line-ups that showed a position instead get the real one.
  const set = db.prepare('UPDATE lineup SET shirt=? WHERE rowid=?');
  for (const l of db.prepare('SELECT l.rowid id, l.shirt was, p.number, p.position FROM lineup l JOIN players p ON p.id=l.player_id WHERE p.number IS NOT NULL').all()) if (shirtOf(l) !== l.was) set.run(shirtOf(l), l.id);
}, () => {
  // The girls' team is now called Sempres.
  db.exec(`UPDATE teams SET slug='sempres', name='Sempres', image=replace(image, '/people/ellas-', '/people/sempres-'), face=replace(face, '/people/ellas-', '/people/sempres-'), about=replace(about, 'Ellas', 'Sempres') WHERE slug='ellas';
  UPDATE sessions SET title=replace(title, 'Ellas', 'Sempres'); UPDATE entries SET kind='sempres' WHERE kind='ellas';
  UPDATE news SET tag=replace(tag, 'Ellas', 'Sempres'), title=replace(title, 'Ellas', 'Sempres'), intro=replace(intro, 'Ellas', 'Sempres'), body=replace(body, 'Ellas', 'Sempres');
  UPDATE photos SET alt=replace(alt, 'Ellas', 'Sempres'), file=replace(file, '/people/ellas-', '/people/sempres-');`);
  seedFaces(db);
}, () => {
  // Trials and events, the announcement bar, parents' questions, the training register, scorers, and notes on forms.
  db.exec(`CREATE TABLE events(id INTEGER PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, day TEXT NOT NULL, start TEXT NOT NULL, finish TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', ages TEXT NOT NULL DEFAULT '', about TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE INDEX by_event ON events(day);
  CREATE TABLE faqs(id INTEGER PRIMARY KEY, q TEXT NOT NULL, a TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE notice(id INTEGER PRIMARY KEY CHECK(id=1), text TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', until TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 0) STRICT;
  INSERT INTO notice(id) VALUES(1);
  CREATE TABLE register(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), day TEXT NOT NULL, present TEXT NOT NULL DEFAULT '[]', UNIQUE(team_id, day)) STRICT;
  ALTER TABLE matches ADD COLUMN goals TEXT NOT NULL DEFAULT '[]'; ALTER TABLE matches ADD COLUMN best INTEGER; ALTER TABLE entries ADD COLUMN note BLOB;`);
  seedExtras(db);
}, () => db.exec(`
  -- An event can have a picture, a video can be hidden, and the social links and address are kept with the contact details.
  ALTER TABLE events ADD COLUMN image TEXT NOT NULL DEFAULT ''; ALTER TABLE clips ADD COLUMN visible INTEGER NOT NULL DEFAULT 1;
  ALTER TABLE details ADD COLUMN facebook TEXT NOT NULL DEFAULT ''; ALTER TABLE details ADD COLUMN instagram TEXT NOT NULL DEFAULT ''; ALTER TABLE details ADD COLUMN tiktok TEXT NOT NULL DEFAULT ''; ALTER TABLE details ADD COLUMN youtube TEXT NOT NULL DEFAULT ''; ALTER TABLE details ADD COLUMN address TEXT NOT NULL DEFAULT '';
  UPDATE details SET facebook='https://www.facebook.com/share/1G3HXmGgKU/', tiktok='https://www.tiktok.com/@jofaballers', youtube='https://www.youtube.com/@JohnnyFootballAcademyTV';`),
// A club's one or two colours. An empty list means they are taken from the badge.
() => db.exec(`ALTER TABLE clubs ADD COLUMN colors TEXT NOT NULL DEFAULT '[]'`),
// Levels: 2 is an owner, 1 an admin, 0 staff with a title. Archived things leave their own table, so no page or list can show them by mistake.
() => db.exec(`ALTER TABLE admins ADD COLUMN title TEXT NOT NULL DEFAULT ''; UPDATE admins SET main=2 WHERE main=1;
  CREATE TABLE archive(id INTEGER PRIMARY KEY, at TEXT NOT NULL, who TEXT NOT NULL, kind TEXT NOT NULL, tbl TEXT NOT NULL, row_id INTEGER NOT NULL, name TEXT NOT NULL, sub TEXT NOT NULL DEFAULT '', day TEXT NOT NULL DEFAULT '', data TEXT NOT NULL, UNIQUE(tbl, row_id)) STRICT`),
// Fingerprint and Face ID sign-in: the public half of each phone's key, and the one-time questions waiting for an answer.
() => db.exec(`CREATE TABLE passkeys(id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, cred TEXT NOT NULL UNIQUE, key BLOB NOT NULL, count INTEGER NOT NULL DEFAULT 0, name TEXT NOT NULL, created TEXT NOT NULL, used TEXT NOT NULL DEFAULT '') STRICT;
  CREATE TABLE asks(hash TEXT PRIMARY KEY, purpose TEXT NOT NULL, admin_id INTEGER NOT NULL, until INTEGER NOT NULL) STRICT`),
// Match summaries, players' faces, up to three pictures in a story, photo groups, and the emails waiting to go out.
() => {
  db.exec(`ALTER TABLE matches ADD COLUMN summary TEXT NOT NULL DEFAULT ''; ALTER TABLE matches ADD COLUMN extra TEXT NOT NULL DEFAULT '';
  ALTER TABLE players ADD COLUMN photo TEXT NOT NULL DEFAULT ''; ALTER TABLE news ADD COLUMN image2 TEXT NOT NULL DEFAULT ''; ALTER TABLE news ADD COLUMN image3 TEXT NOT NULL DEFAULT '';
  ALTER TABLE photos ADD COLUMN category TEXT NOT NULL DEFAULT 'other'; ALTER TABLE photos ADD COLUMN event TEXT NOT NULL DEFAULT ''; ALTER TABLE photos ADD COLUMN added TEXT NOT NULL DEFAULT '';
  UPDATE photos SET category=CASE WHEN alt LIKE '%gym%' THEN 'gym' WHEN alt LIKE '%player%' AND alt NOT LIKE '%training%' THEN 'team' WHEN alt LIKE '%training%' OR alt LIKE '%coach%' OR alt LIKE '%drill%' THEN 'training' ELSE 'other' END;
  CREATE TABLE mails(id INTEGER PRIMARY KEY, entry_id INTEGER NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', box BLOB NOT NULL) STRICT;
  CREATE TRIGGER mails_gone AFTER DELETE ON entries BEGIN DELETE FROM mails WHERE entry_id=old.id; END;
  UPDATE sessions SET place=CASE WHEN title='Starters' THEN 'Starters training field' ELSE 'St. Mulumba Field' END WHERE place IN ('Main field', 'Small pitch', 'All teams');
  UPDATE teams SET ground='Starters training field' WHERE slug='starters' AND ground='St. Mulumba Field';
  UPDATE events SET kind='Trials' WHERE kind='Trial day';`);
  seedPics(db);
},
// Substitutes, captain and coach for each match; event pictures and new dates; player profiles; several coaches; video links from
// anywhere; several announcements; the academy's own email wording; and when each admin last looked at the bell.
() => {
  db.exec(`ALTER TABLE lineup ADD COLUMN sub INTEGER NOT NULL DEFAULT 0; ALTER TABLE lineup ADD COLUMN captain INTEGER NOT NULL DEFAULT 0; ALTER TABLE matches ADD COLUMN coach TEXT NOT NULL DEFAULT '';
  UPDATE lineup SET captain=1 WHERE player_id IN (SELECT id FROM players WHERE captain=1);
  ALTER TABLE news ADD COLUMN bar TEXT NOT NULL DEFAULT ''; ALTER TABLE news ADD COLUMN barred INTEGER NOT NULL DEFAULT 0; ALTER TABLE events ADD COLUMN pics TEXT NOT NULL DEFAULT '[]'; ALTER TABLE events ADD COLUMN postponed INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE players ADD COLUMN profile INTEGER NOT NULL DEFAULT 0; ALTER TABLE players ADD COLUMN agreed INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE teams ADD COLUMN coaches TEXT NOT NULL DEFAULT '[]'; UPDATE teams SET coaches=json_array(json_array(coach, 'Head coach')) WHERE coach<>'';
  ALTER TABLE clips ADD COLUMN link TEXT NOT NULL DEFAULT ''; ALTER TABLE admins ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
  CREATE TABLE notices(id INTEGER PRIMARY KEY, text TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', began INTEGER NOT NULL DEFAULT 0, link TEXT NOT NULL DEFAULT '', until TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  INSERT INTO notices(text, link, until, visible) SELECT text, link, until, visible FROM notice WHERE text<>''; DROP TABLE notice; UPDATE changes SET tbl='', before=NULL, after=NULL WHERE tbl='notice';
  CREATE TABLE words(id INTEGER PRIMARY KEY, form TEXT NOT NULL, what TEXT NOT NULL, subject TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', UNIQUE(form, what)) STRICT;`);
  db.prepare('UPDATE admins SET seen=?').run(Date.now()); db.prepare('UPDATE notices SET began=?').run(Date.now()); seedNotices(db);
  for (const form of ['starters', 'promise', 'talents', 'elites', 'sempres', 'partner', 'volunteer', 'contact']) for (const what of ['received', 'accepted']) if (form !== 'contact' || what === 'received') db.prepare('INSERT INTO words(form, what) VALUES(?,?)').run(form, what);
},
// Forgotten passwords: one waiting link for each person, kept only as a fingerprint. Emails to admins wait locked until they are
// sent or run out. "joined" marks who has finished setting up, now that the phone code is a choice.
// QR cards and who came and went. A card stops working when its person is removed, so a number used again never opens an old card.
() => db.exec(`CREATE TABLE resets(admin_id INTEGER PRIMARY KEY REFERENCES admins(id) ON DELETE CASCADE, token_hash TEXT NOT NULL UNIQUE, until INTEGER NOT NULL) STRICT;
  CREATE TABLE post(id INTEGER PRIMARY KEY, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, kind TEXT NOT NULL, until INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'waiting', box BLOB NOT NULL, UNIQUE(admin_id, kind)) STRICT;
  ALTER TABLE admins ADD COLUMN joined INTEGER NOT NULL DEFAULT 0; UPDATE admins SET joined=1 WHERE hash IS NOT NULL AND (totp IS NOT NULL OR main=0);
  CREATE TABLE cards(id INTEGER PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('player','coach','user')), ref INTEGER NOT NULL, code_hash TEXT NOT NULL UNIQUE, box BLOB NOT NULL, made INTEGER NOT NULL, UNIQUE(kind, ref)) STRICT;
  CREATE TABLE attendance(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, ref INTEGER NOT NULL, name TEXT NOT NULL, part TEXT NOT NULL, type TEXT NOT NULL, day TEXT NOT NULL, came INTEGER NOT NULL, went INTEGER, by_in TEXT NOT NULL, by_out TEXT) STRICT;
  CREATE INDEX attendance_day ON attendance(day, kind, ref);${[['players', 'player'], ['staff', 'coach'], ['admins', 'user']].map(([t, k]) => `
  CREATE TRIGGER ${t}_card AFTER DELETE ON ${t} BEGIN DELETE FROM cards WHERE kind='${k}' AND ref=OLD.id; UPDATE attendance SET ref=-id WHERE kind='${k}' AND ref=OLD.id; END;`).join('')}`),
// The page behind each card. A PIN is kept only as a fingerprint, made with a key that is not in the database, and a phone that has
// entered it holds a random token. Also who may collect each player, who did, and the academy's own on and off choices.
() => db.exec(`CREATE TABLE pages(card_id INTEGER PRIMARY KEY REFERENCES cards(id) ON DELETE CASCADE, salt BLOB NOT NULL, pin BLOB NOT NULL, own INTEGER NOT NULL DEFAULT 0, paused INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, locked INTEGER NOT NULL DEFAULT 0, opened INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE page_logins(token_hash TEXT NOT NULL, card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE, at INTEGER NOT NULL, PRIMARY KEY(token_hash, card_id)) STRICT;
  CREATE TABLE collectors(id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, name TEXT NOT NULL, relation TEXT NOT NULL DEFAULT '') STRICT;
  CREATE TABLE switches(name TEXT PRIMARY KEY, value INTEGER NOT NULL DEFAULT 0) STRICT;
  ALTER TABLE attendance ADD COLUMN got TEXT NOT NULL DEFAULT ''; ALTER TABLE attendance ADD COLUMN got_ok INTEGER NOT NULL DEFAULT 0;`),
// Elections. The vote is secret: one table says who has voted, another holds only a total for each person standing, and nothing joins the two.
// "voted" has no order and no times, so nobody can match a vote to a moment.
() => db.exec(`CREATE TABLE elections(id INTEGER PRIMARY KEY, title TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', until TEXT NOT NULL DEFAULT '', day TEXT NOT NULL DEFAULT '', teams TEXT NOT NULL DEFAULT '[]', stage TEXT NOT NULL DEFAULT 'off' CHECK(stage IN ('off','names','ready','open','closed','done')), key_hash TEXT NOT NULL UNIQUE, box BLOB NOT NULL, able INTEGER NOT NULL DEFAULT 0, parts TEXT NOT NULL DEFAULT '[]', made INTEGER NOT NULL, ended INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE races(id INTEGER PRIMARY KEY, election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE, title TEXT NOT NULL, kind TEXT NOT NULL, team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL, won TEXT NOT NULL DEFAULT '[]') STRICT;
  CREATE TABLE standing(id INTEGER PRIMARY KEY, race_id INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref INTEGER NOT NULL, name TEXT NOT NULL, more TEXT NOT NULL DEFAULT '', part TEXT NOT NULL DEFAULT '', words TEXT NOT NULL DEFAULT '', n INTEGER NOT NULL DEFAULT 0, UNIQUE(race_id, kind, ref)) STRICT;
  CREATE TABLE nominations(id INTEGER PRIMARY KEY, race_id INTEGER NOT NULL REFERENCES races(id) ON DELETE CASCADE, once TEXT NOT NULL UNIQUE, box BLOB NOT NULL, sent INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'new') STRICT;
  CREATE TABLE voted(election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref INTEGER NOT NULL, PRIMARY KEY(election_id, kind, ref)) STRICT, WITHOUT ROWID;
  CREATE TABLE stations(token_hash TEXT PRIMARY KEY, election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE, by TEXT NOT NULL, made INTEGER NOT NULL) STRICT;`),
// Marks a visit that nobody signed out, so the system closed it at the end of the day.
() => db.exec(`ALTER TABLE attendance ADD COLUMN auto INTEGER NOT NULL DEFAULT 0; CREATE INDEX attendance_open ON attendance(day) WHERE went IS NULL;`),
// The words an admin has changed, one row for each page. An empty row means the page has its original wording.
() => { db.exec(`CREATE TABLE copy(id INTEGER PRIMARY KEY, page TEXT NOT NULL UNIQUE, words TEXT NOT NULL DEFAULT '{}') STRICT;`); for (const p of ['head', 'foot', 'home', 'fixtures', 'results', 'match', 'training', 'events', 'team', 'join', 'people', 'news', 'partners', 'about', 'photos', 'videos', 'players', 'volunteer', 'contact', 'safety', 'privacy', 'forms', 'missing']) db.prepare('INSERT INTO copy(page) VALUES(?)').run(p); },
// Which team a player was in before each move, and the day they left it, so a training day is only ever held against the team they were in.
() => db.exec(`CREATE TABLE moves(id INTEGER PRIMARY KEY, player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE, team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE, day TEXT NOT NULL) STRICT;
  CREATE INDEX moves_player ON moves(player_id);
  CREATE TRIGGER players_move AFTER UPDATE OF team_id ON players WHEN OLD.team_id<>NEW.team_id BEGIN INSERT INTO moves(player_id, team_id, day) VALUES(OLD.id, OLD.team_id, date('now', '+1 hour')); END;`),
// Marks a sign-in by name, for someone who came without their card.
() => db.exec(`ALTER TABLE attendance ADD COLUMN hand INTEGER NOT NULL DEFAULT 0;`),
// Wrong sign-in tries for emails that have no account, so the count a visitor sees never says who has one. Only a fingerprint of the email is kept.
() => db.exec(`CREATE TABLE guesses(login_hash TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL) STRICT;`),
// The youngest and oldest player a team is for. Empty means no limit. The forms use them to point a parent to the right team.
// The age range of each team, each player's private date of birth with the cut-out face for their card, and the reports people send after
// training and matches, with the summaries written from them.
() => db.exec(`ALTER TABLE players ADD COLUMN born TEXT NOT NULL DEFAULT ''; ALTER TABLE players ADD COLUMN face TEXT NOT NULL DEFAULT ''; ALTER TABLE teams ADD COLUMN young INTEGER; ALTER TABLE teams ADD COLUMN old INTEGER;
  UPDATE teams SET young=5, old=12 WHERE slug IN ('starters', 'promise'); UPDATE teams SET young=10, old=15 WHERE slug='talents'; UPDATE teams SET young=16 WHERE slug='elites';
  CREATE TABLE reports(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), kind TEXT NOT NULL, day TEXT NOT NULL, match_id INTEGER REFERENCES matches(id) ON DELETE SET NULL, went TEXT NOT NULL, body TEXT NOT NULL, admin_id INTEGER NOT NULL, by_name TEXT NOT NULL, at TEXT NOT NULL, edited TEXT NOT NULL DEFAULT '', off INTEGER NOT NULL DEFAULT 0, uid TEXT UNIQUE, got TEXT NOT NULL DEFAULT '', voice TEXT NOT NULL DEFAULT '', tries INTEGER NOT NULL DEFAULT 0, heard TEXT NOT NULL DEFAULT '', auto INTEGER NOT NULL DEFAULT 0) STRICT; CREATE INDEX reports_day ON reports(day, team_id);
  CREATE TRIGGER admins_reports AFTER DELETE ON admins BEGIN UPDATE reports SET admin_id=0 WHERE admin_id=OLD.id; END;
  CREATE TABLE voices(uid TEXT NOT NULL, n INTEGER NOT NULL, admin_id INTEGER NOT NULL, report_id INTEGER REFERENCES reports(id) ON DELETE CASCADE, type TEXT NOT NULL, body BLOB NOT NULL, words TEXT, at TEXT NOT NULL, PRIMARY KEY(uid, n)) STRICT; CREATE INDEX voices_report ON voices(report_id);
  CREATE TABLE summaries(team_id INTEGER NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, words TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(team_id, kind, key)) STRICT;
  INSERT OR IGNORE INTO switches(name, value) VALUES('version', 2000002);`), // the last version before owners got an email for each one
  // Version 2.1's email goes out once more, now short and with the PDF guide.
  () => db.exec("UPDATE switches SET value=2000002 WHERE name='version' AND value=2001000"),
  // Social media accounts are one list, in the order they show, so any number can be added. The four old columns are no longer read.
  () => { db.exec("ALTER TABLE details ADD COLUMN socials TEXT NOT NULL DEFAULT '[]'"); const d = db.prepare('SELECT facebook, instagram, tiktok, youtube FROM details WHERE id=1').get(); if (d) db.prepare('UPDATE details SET socials=? WHERE id=1').run(JSON.stringify(['facebook', 'instagram', 'tiktok', 'youtube'].filter(k => d[k]).map(k => [k, d[k]]))); },
  // Events go on the announcement bar by themselves, unless this is turned off for one.
  () => db.exec('ALTER TABLE events ADD COLUMN onbar INTEGER NOT NULL DEFAULT 1'),
  // The survey after training. Which phones have answered is kept apart from the answers, and nothing joins the two.
  () => db.exec(`CREATE TABLE survey_answers(id TEXT PRIMARY KEY, day TEXT NOT NULL, role TEXT NOT NULL, team_id INTEGER, feel INTEGER, learn INTEGER, rate INTEGER, box BLOB) STRICT, WITHOUT ROWID; CREATE INDEX survey_day ON survey_answers(day);
  CREATE TABLE survey_phones(phone TEXT PRIMARY KEY, day TEXT NOT NULL) STRICT, WITHOUT ROWID`),
  // An election with a voting day shows on the Events page by itself, unless this is turned off for one.
  () => db.exec('ALTER TABLE elections ADD COLUMN shown INTEGER NOT NULL DEFAULT 1'),
  // The survey's questions, written in the admin. A question that has answers is never changed: it is retired, and the new wording takes its place.
  () => db.exec(`CREATE TABLE survey_questions(id INTEGER PRIMARY KEY, spot INTEGER NOT NULL, text TEXT NOT NULL, type TEXT NOT NULL, opts TEXT NOT NULL DEFAULT '[]', who TEXT NOT NULL, must INTEGER NOT NULL DEFAULT 1, gone INTEGER NOT NULL DEFAULT 0) STRICT;
  INSERT INTO survey_questions(id, spot, text, type, opts, who) VALUES(1, 1, 'How was today’s training?', 'faces', '[]', '["player"]'), (2, 2, 'Did you learn anything new today?', 'one', '["Yes","A little","No"]', '["player"]'), (3, 3, 'How did the coach do?', 'stars', '[]', '["player"]');
  ALTER TABLE survey_answers ADD COLUMN picks TEXT NOT NULL DEFAULT '{}'; UPDATE survey_answers SET picks='{"1":'||feel||',"2":'||learn||',"3":'||(rate-1)||'}' WHERE role='player' AND feel IS NOT NULL AND learn IS NOT NULL AND rate IS NOT NULL;
  ALTER TABLE survey_answers DROP COLUMN feel; ALTER TABLE survey_answers DROP COLUMN learn; ALTER TABLE survey_answers DROP COLUMN rate`),
  // Many surveys, each with its own link, questions and answers. The first is the one after training, and keeps its link, its questions and its answers.
  () => db.exec(`CREATE TABLE surveys(id INTEGER PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', link TEXT NOT NULL UNIQUE, auto INTEGER NOT NULL DEFAULT 0, closes TEXT NOT NULL DEFAULT '', live INTEGER NOT NULL DEFAULT 1, hand INTEGER NOT NULL DEFAULT 0, names INTEGER NOT NULL DEFAULT 1, who TEXT NOT NULL, made INTEGER NOT NULL DEFAULT 0) STRICT;
  INSERT INTO surveys(id, title, link, auto, live, hand, names, who) VALUES(1, 'Training survey', '', 1, coalesce((SELECT value FROM switches WHERE name='survey'), 1), coalesce((SELECT value FROM switches WHERE name='surveyhand'), 0), coalesce((SELECT value FROM switches WHERE name='surveyname'), 1), '["player","staff","parent","observer"]'); DELETE FROM switches WHERE name IN ('survey','surveyhand','surveyname');
  ALTER TABLE survey_questions ADD COLUMN survey_id INTEGER NOT NULL DEFAULT 1; ALTER TABLE survey_phones ADD COLUMN survey_id INTEGER NOT NULL DEFAULT 1; ALTER TABLE survey_answers ADD COLUMN survey_id INTEGER NOT NULL DEFAULT 1; DROP INDEX survey_day; CREATE INDEX survey_days ON survey_answers(survey_id, day)`),
  // Notifications. A phone is kept as its push address, locked, with a scramble of it to find it again, and what it asked to hear about: nothing says whose it is.
  // push_items remembers what people were last told about each match, story and event ("told"), any change still waiting ("state"), the reminders already sent
  // ("near") and whether an admin asked to keep it quiet. push_notes is the queue: "upto" is how far down the list of phones a
  // notification has gone, so a restart never sends it twice. push_tries holds only the few phones whose push service asked to wait.
  () => db.exec(`CREATE TABLE push_keys(id INTEGER PRIMARY KEY CHECK(id=1), pub TEXT NOT NULL, box BLOB NOT NULL) STRICT;
  CREATE TABLE push_subs(id INTEGER PRIMARY KEY, mark TEXT NOT NULL UNIQUE, box BLOB NOT NULL, topics INTEGER NOT NULL, teams INTEGER NOT NULL DEFAULT 0, who TEXT NOT NULL DEFAULT '', day TEXT NOT NULL) STRICT;
  CREATE TABLE push_items(key TEXT PRIMARY KEY, told TEXT, state TEXT NOT NULL DEFAULT '', since INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL DEFAULT 0, near INTEGER NOT NULL DEFAULT 0, quiet INTEGER NOT NULL DEFAULT 0) STRICT, WITHOUT ROWID;
  CREATE TABLE push_notes(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, tag TEXT NOT NULL, parts TEXT NOT NULL DEFAULT '[]', topic INTEGER NOT NULL DEFAULT 0, teams INTEGER NOT NULL DEFAULT 0, who TEXT NOT NULL DEFAULT '', by TEXT NOT NULL DEFAULT '', made INTEGER NOT NULL, due INTEGER NOT NULL, ends INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'waiting', upto INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, lost INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE INDEX push_waiting ON push_notes(due) WHERE state IN ('waiting','sending');
  CREATE TABLE push_tries(note_id INTEGER NOT NULL REFERENCES push_notes(id) ON DELETE CASCADE, sub_id INTEGER NOT NULL REFERENCES push_subs(id) ON DELETE CASCADE, n INTEGER NOT NULL, due INTEGER NOT NULL, PRIMARY KEY(note_id, sub_id)) STRICT, WITHOUT ROWID`),
  // When what a reminder is about will be over. It leaves the bell then.
  () => db.exec('ALTER TABLE push_notes ADD COLUMN over INTEGER NOT NULL DEFAULT 0'),
  // Notifications written now and sent later, once or several times. "used" counts the times that have come, and "sent" the ones that went out.
  () => db.exec(`CREATE TABLE push_plans(id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', url TEXT NOT NULL, topic INTEGER NOT NULL DEFAULT 0, by TEXT NOT NULL, first INTEGER NOT NULL, next INTEGER NOT NULL, every TEXT NOT NULL, times INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'on') STRICT`),
  // For the player card: the stronger foot, and the coach's scores out of 30 for technique, physicality and mentality. Empty means not scored yet.
  () => db.exec("ALTER TABLE players ADD COLUMN foot TEXT NOT NULL DEFAULT ''; ALTER TABLE players ADD COLUMN tech INTEGER; ALTER TABLE players ADD COLUMN phys INTEGER; ALTER TABLE players ADD COLUMN ment INTEGER"),
  // Days called off together, as one break: its first and last date, "2027-01-02/2027-01-31". Empty for a day called off on its own.
  () => db.exec("ALTER TABLE cancels ADD COLUMN span TEXT NOT NULL DEFAULT ''"),
  // A coach who signs in. Like staff, they can do only what they are given, and line-ups can be part of it.
  () => db.exec('ALTER TABLE admins ADD COLUMN coach INTEGER NOT NULL DEFAULT 0'),
  // The team chat. "rev" goes up with every change to a message, so a page can ask for what changed since it last looked. "box" holds the words, locked.
  // chat_subs are the phones and computers of people who sign in: "login" is the sign-in they belong to, and "upto" the last message they were told about.
  () => db.exec(`CREATE TABLE chat(id INTEGER PRIMARY KEY, uid TEXT NOT NULL UNIQUE, rev INTEGER NOT NULL, kind TEXT NOT NULL, admin_id INTEGER NOT NULL, who TEXT NOT NULL, role TEXT NOT NULL, box BLOB NOT NULL, at INTEGER NOT NULL, reply INTEGER, gone INTEGER NOT NULL DEFAULT 0, pinned INTEGER NOT NULL DEFAULT 0, pin_by TEXT NOT NULL DEFAULT '', to_id INTEGER, to_name TEXT NOT NULL DEFAULT '', due TEXT NOT NULL DEFAULT '', done INTEGER NOT NULL DEFAULT 0, done_by TEXT NOT NULL DEFAULT '') STRICT;
  CREATE INDEX chat_rev ON chat(rev); CREATE INDEX chat_tasks ON chat(done) WHERE kind='task';
  CREATE TABLE chat_votes(msg_id INTEGER NOT NULL REFERENCES chat(id) ON DELETE CASCADE, admin_id INTEGER NOT NULL, pick INTEGER NOT NULL, PRIMARY KEY(msg_id, admin_id)) STRICT, WITHOUT ROWID;
  CREATE TABLE chat_voices(uid TEXT NOT NULL, n INTEGER NOT NULL, admin_id INTEGER NOT NULL, type TEXT NOT NULL, body BLOB NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(uid, n)) STRICT;
  CREATE TABLE chat_subs(id INTEGER PRIMARY KEY, mark TEXT NOT NULL UNIQUE, box BLOB NOT NULL, admin_id INTEGER NOT NULL REFERENCES admins(id) ON DELETE CASCADE, login TEXT NOT NULL, upto INTEGER NOT NULL DEFAULT 0, tries INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL) STRICT;
  ALTER TABLE admins ADD COLUMN chat_seen INTEGER NOT NULL DEFAULT 0; ALTER TABLE admins ADD COLUMN chat_got INTEGER NOT NULL DEFAULT 0; ALTER TABLE admins ADD COLUMN chat_news INTEGER NOT NULL DEFAULT 0`),
  // A new person sees only the messages after this one. -1 is everything, and everybody who was already here keeps that.
  () => db.exec('ALTER TABLE admins ADD COLUMN chat_from INTEGER NOT NULL DEFAULT -1'),
  // A profile picture, one for each person who signs in. "tag" is new with every picture, so a phone never keeps showing the last one.
  () => db.exec('CREATE TABLE admin_pics(admin_id INTEGER PRIMARY KEY REFERENCES admins(id) ON DELETE CASCADE, tag TEXT NOT NULL, type TEXT NOT NULL, body BLOB NOT NULL) STRICT'),
  // The number of a person who was removed is never given to anybody else, or the new person would own their old messages, tasks and recordings. "people" in
  // switches is the highest number ever used. A message or task from before a person was added was never theirs, so it is let go here; it keeps its name.
  () => db.exec(`INSERT INTO switches(name, value) SELECT 'people', max(coalesce((SELECT max(id) FROM admins), 0), coalesce((SELECT max(admin_id) FROM chat), 0), coalesce((SELECT max(to_id) FROM chat), 0), coalesce((SELECT max(admin_id) FROM chat_votes), 0), coalesce((SELECT max(admin_id) FROM changes), 0), coalesce((SELECT max(admin_id) FROM voices), 0));
  CREATE TRIGGER admins_number AFTER DELETE ON admins BEGIN UPDATE switches SET value=max(value, OLD.id) WHERE name='people'; END;
  UPDATE chat SET admin_id=0 WHERE at<(SELECT CAST(strftime('%s', a.created) AS INTEGER)*1000 FROM admins a WHERE a.id=chat.admin_id);
  UPDATE chat SET to_id=0 WHERE at<(SELECT CAST(strftime('%s', a.created) AS INTEGER)*1000 FROM admins a WHERE a.id=chat.to_id)`)];
// The number for a new person: one that nobody has ever had.
export const nextPerson = () => Math.max(db.prepare('SELECT max(id) n FROM admins').get().n ?? 0, db.prepare("SELECT value n FROM switches WHERE name='people'").get()?.n ?? 0) + 1;
for (let v = version(); v < STEPS.length; v++) tx(() => { STEPS[v](); setVersion(v + 1); });
export const all = (sql, ...a) => db.prepare(sql).all(...a);
