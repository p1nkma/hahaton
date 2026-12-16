-- КиберЩит-55: Эталонная схема БД PostgreSQL 16 (23 таблицы, 3НФ)
-- Согласована 1:1 с ER-диаграммами Модуля В (рис. 7А и 7Б в 01.03.pdf) и тестами T01-T10.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ==================== ДОМЕН 1: AI-SOC, СМЕНЫ И КИБЕРГИГИЕНА (12 таблиц) ====================

CREATE TABLE district (
  district_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE organization (
  org_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  district_id UUID NOT NULL REFERENCES district(district_id),
  tenant_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  msp_plan TEXT NOT NULL DEFAULT 'none',
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE account (
  user_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organization(org_id),
  alias TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE membership (
  member_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES account(user_id),
  role TEXT NOT NULL CHECK (role IN ('l1','l2','author','msp','org_admin','junior','methodist','director','mlops')),
  shift_code TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ NOT NULL
);

CREATE TABLE campaign (
  campaign_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organization(org_id),
  cohort_code TEXT NOT NULL,
  delivered INT NOT NULL CHECK (delivered >= 0),
  clicks INT NOT NULL CHECK (clicks >= 0 AND clicks <= delivered),
  mfa_enabled INT NOT NULL CHECK (mfa_enabled >= 0),
  mfa_total INT NOT NULL CHECK (mfa_total >= mfa_enabled)
);

CREATE TABLE incident (
  incident_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organization(org_id),
  member_id UUID REFERENCES membership(member_id),
  external_ref TEXT NOT NULL,
  ai_mode TEXT NOT NULL CHECK (ai_mode IN ('assisted', 'blind_no_ai')),
  state TEXT NOT NULL CHECK (state IN ('registered', 'triage', 'l2_work', 'awaiting_org', 'l2_check', 'bg_confirmed', 'closed')),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_at TIMESTAMPTZ,
  UNIQUE (org_id, external_ref)
);

CREATE TABLE assignment_history (
  history_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES incident(incident_id),
  member_id UUID NOT NULL REFERENCES membership(member_id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE action_plan (
  plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES incident(incident_id),
  approved_member_id UUID NOT NULL REFERENCES membership(member_id),
  version_no INT NOT NULL CHECK (version_no >= 1),
  text TEXT NOT NULL,
  signature_ref TEXT NOT NULL,
  UNIQUE (incident_id, version_no)
);

CREATE TABLE event_review (
  review_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES organization(org_id),
  reviewer_id UUID NOT NULL REFERENCES membership(member_id),
  sample_id TEXT NOT NULL,
  external_ref TEXT NOT NULL,
  model_verdict TEXT NOT NULL CHECK (model_verdict IN ('background', 'incident')),
  expert_verdict TEXT NOT NULL CHECK (expert_verdict IN ('background', 'incident')),
  is_critical_miss BOOLEAN NOT NULL DEFAULT FALSE,
  review_minutes INT NOT NULL DEFAULT 0 CHECK (review_minutes >= 0)
);

CREATE TABLE notification (
  notice_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES incident(incident_id),
  signer_member_id UUID NOT NULL REFERENCES membership(member_id),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  receipt_ref TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'accepted'))
);

CREATE TABLE plan_reply (
  reply_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES action_plan(plan_id),
  author_id UUID NOT NULL REFERENCES account(user_id),
  message_id TEXT NOT NULL UNIQUE,
  result TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE verification (
  check_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reply_id UUID NOT NULL REFERENCES plan_reply(reply_id),
  verifier_member_id UUID NOT NULL REFERENCES membership(member_id),
  success BOOLEAN NOT NULL,
  reason TEXT,
  review_minutes INT NOT NULL CHECK (review_minutes >= 0 AND review_minutes <= 60),
  checked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ==================== ДОМЕН 2: ПОЛИГОН M3-M5, ПРАКТИКА {XOR} И ПОРТФОЛИО (11 таблиц) ====================

CREATE TABLE partner_task (
  task_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employer_id UUID NOT NULL REFERENCES account(user_id),
  access_mode TEXT NOT NULL CHECK (access_mode IN ('open', 'nda_invite')),
  status TEXT NOT NULL,
  deadline TIMESTAMPTZ NOT NULL
);

CREATE TABLE project (
  project_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES account(user_id),
  task_id UUID REFERENCES partner_task(task_id),
  title TEXT NOT NULL,
  rights_state TEXT NOT NULL CHECK (rights_state IN ('verified', 'pending', 'revoked')),
  reply_due_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE version (
  version_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES project(project_id),
  version_no TEXT NOT NULL,
  sha256 CHAR(64) NOT NULL,
  object_ref TEXT NOT NULL,
  UNIQUE (project_id, version_no)
);

CREATE TABLE admission (
  admission_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id UUID NOT NULL REFERENCES version(version_id),
  evidence_ref TEXT NOT NULL,
  scope TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'revoked')),
  valid_until TIMESTAMPTZ NOT NULL
);

CREATE TABLE run (
  run_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id UUID NOT NULL REFERENCES version(version_id),
  verdict TEXT NOT NULL CHECK (verdict IN ('clean', 'defects_found', 'failed')),
  protocol_ref TEXT NOT NULL,
  finished_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE finding (
  finding_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES run(run_id),
  component_ref TEXT NOT NULL,
  cve TEXT NOT NULL,
  fix_diff_ref TEXT,
  resolved_in_run_id UUID REFERENCES run(run_id)
);

CREATE TABLE peer_review (
  review_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL REFERENCES run(run_id),
  member_id UUID NOT NULL REFERENCES membership(member_id),
  verdict TEXT NOT NULL,
  scenario TEXT NOT NULL,
  review_minutes INT NOT NULL DEFAULT 0 CHECK (review_minutes >= 0)
);

CREATE TABLE passport (
  passport_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id UUID NOT NULL UNIQUE REFERENCES run(run_id),
  signer_member_id UUID NOT NULL REFERENCES membership(member_id),
  signature_ref TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE practice (
  entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES account(user_id),
  incident_id UUID REFERENCES incident(incident_id),
  run_id UUID REFERENCES run(run_id),
  mentor_member_id UUID NOT NULL REFERENCES membership(member_id),
  grade INT NOT NULL CHECK (grade BETWEEN 0 AND 6),
  CONSTRAINT practice_exactly_one_source_xor CHECK ((incident_id IS NOT NULL) <> (run_id IS NOT NULL))
);

CREATE TABLE assessment (
  entry_id UUID PRIMARY KEY REFERENCES practice(entry_id),
  exam_mode TEXT NOT NULL CHECK (exam_mode IN ('assisted', 'blind_no_ai')),
  rubric_score INT NOT NULL CHECK (rubric_score BETWEEN 0 AND 6),
  mentor_minutes INT NOT NULL CHECK (mentor_minutes >= 0),
  recheck_member_id UUID REFERENCES membership(member_id),
  recheck_score INT CHECK (recheck_score BETWEEN 0 AND 6),
  methodist_id UUID REFERENCES membership(member_id),
  accepted_at TIMESTAMPTZ
);

CREATE TABLE consent (
  consent_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES practice(entry_id),
  employer_id UUID NOT NULL REFERENCES account(user_id),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);
