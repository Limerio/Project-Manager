UPDATE board_columns SET name = 'In progress', position = 0 WHERE name = 'Backlog';
UPDATE board_columns SET name = 'Reviewing', position = 1 WHERE name = 'Todo';
UPDATE board_columns SET name = 'Validating', position = 2 WHERE name = 'Doing';
UPDATE board_columns SET position = 3 WHERE name = 'Done';
