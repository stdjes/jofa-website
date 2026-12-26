// The tables. Each later change is added to the end of the list, never edited in place.
import { db, tx, version, setVersion } from '#platform';
import { seed } from '../seed/seed.js';
const STEPS = [() => {
  db.exec(`
  CREATE TABLE teams(id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, ages TEXT NOT NULL, image TEXT NOT NULL, face TEXT NOT NULL, sort INTEGER NOT NULL) STRICT;
  CREATE TABLE clubs(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, crest TEXT NOT NULL, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE players(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), first TEXT NOT NULL, last TEXT NOT NULL DEFAULT '', number INTEGER, position TEXT NOT NULL DEFAULT '', captain INTEGER NOT NULL DEFAULT 0, visible INTEGER NOT NULL DEFAULT 0, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE staff(id INTEGER PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', visible INTEGER NOT NULL DEFAULT 1, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE matches(id INTEGER PRIMARY KEY, team_id INTEGER NOT NULL REFERENCES teams(id), club_id INTEGER NOT NULL REFERENCES clubs(id), kickoff TEXT NOT NULL, home INTEGER NOT NULL DEFAULT 1, venue TEXT NOT NULL DEFAULT '', jofa INTEGER, theirs INTEGER, sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE lineup(match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE, name TEXT NOT NULL, shirt TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL) STRICT;
  CREATE TABLE sessions(id INTEGER PRIMARY KEY, title TEXT NOT NULL, weekday INTEGER NOT NULL CHECK(weekday BETWEEN 1 AND 7), start TEXT NOT NULL, minutes INTEGER NOT NULL, place TEXT NOT NULL DEFAULT '', sample INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE news(id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, tag TEXT NOT NULL, intro TEXT NOT NULL, image TEXT NOT NULL, cutout TEXT NOT NULL, score TEXT NOT NULL DEFAULT '', published TEXT NOT NULL, visible INTEGER NOT NULL DEFAULT 1, lead INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE clips(id INTEGER PRIMARY KEY, title TEXT NOT NULL, file TEXT NOT NULL, cover TEXT NOT NULL, youtube TEXT NOT NULL DEFAULT '', sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE TABLE photos(id INTEGER PRIMARY KEY, file TEXT NOT NULL, alt TEXT NOT NULL, wide INTEGER NOT NULL DEFAULT 0, sort INTEGER NOT NULL DEFAULT 0) STRICT;
  CREATE INDEX by_kickoff ON matches(kickoff);`);
  seed(db);
}];
for (let v = version(); v < STEPS.length; v++) tx(() => { STEPS[v](); setVersion(v + 1); });
export const all = (sql, ...a) => db.prepare(sql).all(...a);
