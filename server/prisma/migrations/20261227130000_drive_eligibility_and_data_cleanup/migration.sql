-- Structured drive eligibility. An empty list means open to every branch / year.
ALTER TABLE "Drive" ADD COLUMN "eligibleBranches" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Drive" ADD COLUMN "eligibleYears" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- One fixed branch list (CSE, IT, ECE, EEE, ME, CE, Other), same mapping as utils/branches.js.
CREATE FUNCTION pg_temp.placepro_branch(v TEXT) RETURNS TEXT AS $$
  SELECT CASE
    WHEN v IS NULL OR btrim(v) = '' THEN v
    WHEN lower(btrim(v)) IN ('cse', 'cs', 'computer', 'computer science', 'computer engineering',
                            'computer science engineering', 'computer science and engineering',
                            'computer science & engineering', 'comp') THEN 'CSE'
    WHEN lower(btrim(v)) IN ('it', 'information technology', 'info tech') THEN 'IT'
    WHEN lower(btrim(v)) IN ('ece', 'ec', 'e&c', 'e & c', 'e&tc', 'electronics', 'electronics and communication',
                            'electronics & communication', 'electronics and communication engineering',
                            'electronics engineering') THEN 'ECE'
    WHEN lower(btrim(v)) IN ('eee', 'ee', 'electrical', 'electrical engineering',
                            'electrical and electronics', 'electrical & electronics') THEN 'EEE'
    WHEN lower(btrim(v)) IN ('me', 'mech', 'mechanical', 'mechanical engineering') THEN 'ME'
    WHEN lower(btrim(v)) IN ('ce', 'civil', 'civil engineering') THEN 'CE'
    WHEN lower(btrim(v)) = 'other' THEN 'Other'
    ELSE 'Other'
  END
$$ LANGUAGE SQL IMMUTABLE;

UPDATE "Student" SET "branch" = pg_temp.placepro_branch("branch") WHERE "branch" IS NOT NULL AND btrim("branch") <> '';
UPDATE "User" SET "branch" = pg_temp.placepro_branch("branch") WHERE "role" = 'student' AND "branch" IS NOT NULL AND btrim("branch") <> '';

-- Old notification targets ('CSE', '2025') become 'branch:CSE' / 'year:2025'.
UPDATE "Notification" SET "target" = 'year:' || btrim("target") WHERE btrim("target") ~ '^\d{4}$';
UPDATE "Notification" SET "target" = 'branch:' || pg_temp.placepro_branch("target")
  WHERE "target" <> 'all' AND "target" NOT LIKE 'branch:%' AND "target" NOT LIKE 'year:%';

-- Admin pages read Student.readiness; copy the real score from Progress.
UPDATE "Student" s SET "readiness" = p."readinessScore" FROM "Progress" p WHERE p."userId" = s."userId";

-- Link directory rows an admin added before the student registered.
UPDATE "Student" s SET "userId" = u."id"
  FROM "User" u
  WHERE s."userId" IS NULL AND lower(s."email") = lower(u."email") AND u."role" = 'student'
    AND NOT EXISTS (SELECT 1 FROM "Student" s2 WHERE s2."userId" = u."id");

-- Placed follows applications for students who applied through PlacePro
-- (students marked placed by hand with no applications are left alone).
UPDATE "Student" s SET "placed" = EXISTS (
  SELECT 1 FROM "Application" a WHERE a."userId" = s."userId" AND a."status" = 'Selected'
) WHERE s."userId" IS NOT NULL
  AND EXISTS (SELECT 1 FROM "Application" a WHERE a."userId" = s."userId");
