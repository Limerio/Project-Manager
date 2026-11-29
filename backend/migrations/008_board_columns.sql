-- Legacy column renames from the original board layout.
-- Safe to re-run: only renames when the old names still exist, and never
-- turns Todo into a second Reviewing column when Reviewing already exists.

UPDATE board_columns SET name = 'In progress', position = 0 WHERE name = 'Backlog';

UPDATE board_columns bc
SET name = 'Reviewing', position = 1
WHERE bc.name = 'Todo'
  AND NOT EXISTS (
    SELECT 1
    FROM board_columns x
    WHERE x.project_id = bc.project_id
      AND x.name = 'Reviewing'
  );

UPDATE board_columns SET name = 'Validating', position = 2 WHERE name = 'Doing';
UPDATE board_columns SET position = 3 WHERE name = 'Done';
