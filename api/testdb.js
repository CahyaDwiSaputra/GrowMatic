const mysql = require('mysql');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_growmatic_new'
});

db.connect(err => {
  if (err) {
    console.error('connect error', err);
    process.exit(1);
  }
  db.query('SHOW TABLES', (e, r) => {
    if (e) console.error('query error', e);
    else console.log('tables', r);
    process.exit(0);
  });
});
