// =============================================================
// taskStats.js - Shared task calculations
// -------------------------------------------------------------
// "Overdue" is not stored in the database. A task is overdue when
// it is not Completed and its due date is before today.
// The SQL below adds an "is_overdue" column (1 or 0) to task queries.
// =============================================================

const OVERDUE_SQL = "(t.status <> 'Completed' AND t.due_date < date('now', 'localtime'))";

// Count tasks by group. Each task must have "status" and "is_overdue".
//   completed = status is Completed
//   overdue   = not completed and past the due date
//   pending   = everything else (Pending or In Progress, not late)
function calculateTaskStats(tasks) {
  let completed = 0;
  let overdue = 0;
  let pending = 0;
  let inProgress = 0;

  tasks.forEach(function (task) {
    if (task.status === 'Completed') {
      completed++;
    } else if (Number(task.is_overdue) === 1) {
      overdue++;
    } else {
      pending++;
      if (task.status === 'In Progress') {
        inProgress++;
      }
    }
  });

  const total = tasks.length;
  // Percentage of completed tasks, rounded to a whole number
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

  return {
    total: total,
    completed: completed,
    pending: pending,
    inProgress: inProgress,
    overdue: overdue,
    completionRate: completionRate
  };
}

module.exports = { OVERDUE_SQL, calculateTaskStats };
