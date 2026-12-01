require('dotenv').config();
const { query, pool } = require('../config/db');

// Create-only: never overwrite questions for an existing scored test.
const questions = [
  {
    question: 'Which data structure uses LIFO?',
    options: ['Queue', 'Stack', 'Graph'],
    correctAnswer: 'Stack',
  },
  {
    question: 'What is the search complexity of a balanced binary search tree?',
    options: ['O(n)', 'O(log n)', 'O(1)'],
    correctAnswer: 'O(log n)',
  },
];

query(
  `INSERT INTO tests (id, subject, branch, questions)
   VALUES ($1, $2, $3, $4::jsonb)
   ON CONFLICT (id) DO NOTHING
   RETURNING id`,
  ['data-structures-v1', 'Data Structures', 'CSE', JSON.stringify(questions)]
)
  .then((res) => {
    console.log(
      res.rows.length > 0
        ? 'Created data-structures-v1.'
        : 'Test already exists. No changes made.'
    );
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
