const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'db_growmatic'
});

db.connect(err => {
  if (err) {
    console.error('Koneksi database MySQL gagal:', err);
    process.exit(1); 
  }
  
  db.query('DESCRIBE users', (err, results) => {
    if (err) {
        console.error('Query error:', err);
    } else {
        console.log('Results:', results);
    }
    db.end();
  });
});
