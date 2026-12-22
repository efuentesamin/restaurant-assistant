-- Private H11-01 storage schema. Not the API 1.1 lifecycle implementation.
CREATE TABLE metadata (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
) STRICT;

CREATE TABLE tasks (
    task_id TEXT PRIMARY KEY CHECK (length(task_id) > 0),
    revision INTEGER NOT NULL CHECK (revision >= 0),
    projection_json TEXT NOT NULL CHECK (json_valid(projection_json))
) STRICT;

CREATE TABLE assignments (
    assignment_id TEXT PRIMARY KEY CHECK (length(assignment_id) > 0),
    task_id TEXT NOT NULL REFERENCES tasks(task_id),
    workspace TEXT NOT NULL CHECK (length(workspace) > 0),
    mode TEXT NOT NULL CHECK (mode IN ('MANUAL', 'ORCHESTRATED')),
    definition_json TEXT NOT NULL CHECK (json_valid(definition_json)),
    created_at TEXT NOT NULL,
    ended_at TEXT,
    UNIQUE (assignment_id, task_id)
) STRICT;
CREATE UNIQUE INDEX active_task ON assignments(task_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX active_workspace ON assignments(workspace) WHERE ended_at IS NULL;

CREATE TABLE evidence (
    evidence_id TEXT PRIMARY KEY CHECK (length(evidence_id) > 0),
    assignment_id TEXT NOT NULL REFERENCES assignments(assignment_id),
    payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
    digest TEXT NOT NULL,
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE transitions (
    sequence INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id TEXT NOT NULL REFERENCES tasks(task_id),
    assignment_id TEXT,
    revision INTEGER NOT NULL CHECK (revision > 0),
    operation TEXT NOT NULL,
    payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
    created_at TEXT NOT NULL,
    UNIQUE (task_id, revision),
    FOREIGN KEY (assignment_id, task_id) REFERENCES assignments(assignment_id, task_id)
) STRICT;

CREATE TABLE requests (
    request_id TEXT PRIMARY KEY CHECK (length(request_id) > 0),
    operation TEXT NOT NULL,
    normalized_json TEXT NOT NULL CHECK (json_valid(normalized_json)),
    context_json TEXT NOT NULL CHECK (json_valid(context_json)),
    digest TEXT NOT NULL,
    response_json TEXT NOT NULL CHECK (json_valid(response_json)),
    created_at TEXT NOT NULL
) STRICT;

-- Writable connections must enable PRAGMA recursive_triggers = ON so that
-- these DELETE guards also reject implicit deletions from INSERT OR REPLACE.
CREATE TRIGGER task_revision_monotonic BEFORE UPDATE ON tasks
WHEN NEW.task_id IS NOT OLD.task_id OR NEW.revision <= OLD.revision
BEGIN SELECT RAISE(ABORT, 'task identity or revision regression'); END;
CREATE TRIGGER task_no_delete BEFORE DELETE ON tasks
BEGIN SELECT RAISE(ABORT, 'retain task revision across assignments'); END;
CREATE TRIGGER assignment_identity_immutable BEFORE UPDATE ON assignments
WHEN NEW.assignment_id IS NOT OLD.assignment_id OR NEW.task_id IS NOT OLD.task_id
  OR NEW.workspace IS NOT OLD.workspace OR NEW.mode IS NOT OLD.mode
  OR NEW.definition_json IS NOT OLD.definition_json OR NEW.created_at IS NOT OLD.created_at
  OR OLD.ended_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'immutable assignment'); END;
CREATE TRIGGER assignment_no_delete BEFORE DELETE ON assignments
BEGIN SELECT RAISE(ABORT, 'immutable assignment'); END;
CREATE TRIGGER evidence_no_update BEFORE UPDATE ON evidence
BEGIN SELECT RAISE(ABORT, 'immutable evidence'); END;
CREATE TRIGGER evidence_no_delete BEFORE DELETE ON evidence
BEGIN SELECT RAISE(ABORT, 'immutable evidence'); END;
CREATE TRIGGER transition_no_update BEFORE UPDATE ON transitions
BEGIN SELECT RAISE(ABORT, 'append-only history'); END;
CREATE TRIGGER transition_no_delete BEFORE DELETE ON transitions
BEGIN SELECT RAISE(ABORT, 'append-only history'); END;
CREATE TRIGGER request_no_update BEFORE UPDATE ON requests
BEGIN SELECT RAISE(ABORT, 'immutable request'); END;
CREATE TRIGGER request_no_delete BEFORE DELETE ON requests
BEGIN SELECT RAISE(ABORT, 'immutable request'); END;
PRAGMA user_version = 1;
