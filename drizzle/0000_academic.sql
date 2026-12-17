CREATE TABLE accounts(owner TEXT PRIMARY KEY, revision INTEGER NOT NULL, token TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE student(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE university(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE policy(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE program(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE goal(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE scholarship(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE semester(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE course(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE enrollment(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE assessment(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE grade(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE schedule(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
--> statement-breakpoint
CREATE TABLE scenario(owner TEXT NOT NULL REFERENCES accounts(owner) ON DELETE CASCADE, id TEXT NOT NULL, body TEXT NOT NULL CHECK(json_valid(body)), position INTEGER NOT NULL, PRIMARY KEY(owner,id));
