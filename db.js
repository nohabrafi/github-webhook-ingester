import {Pool} from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    console.error('Database URL missing!');
    process.exit(1);
}

const pool = new Pool({
    connectionString
});

pool.on('error', (error) => {
    console.error('Unexpected DB pool error', error);
    process.exit(1);
});

export async function query(sql, params) {
    const result = await pool.query(sql, params);
    return result.rows;
}

export async function queryOne(sql,params){
    const result = await pool.query(sql, params);
    return result.rows[0] ?? null;
}

export async function connect() {
    const client = await pool.connect();
    return client;
}


export async function insertMany(table,columns,rows) {
    if (rows.length === 0) return;

    // this is a coordinate-to-index conversion — a pattern that shows up constantly in programming whenever you map a 2D grid onto a flat array
    // builds: ($1, $2, $3), ($4, $5, $6), ($7, $8, $9)
    const placeholders = rows.map((_, rowIndex) => {
        const rowArray = columns.map((_, colIndex) => `$${rowIndex * columns.length + colIndex + 1}`);
        const comaSeparatedRow = rowArray.join(', ');
        return `(${comaSeparatedRow})`;

    }).join(', ');

    const values = rows.flatMap(row => columns.map(column => row[column]));

    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${placeholders} ON CONFLICT (sha) DO NOTHING`;

    await query(sql, values);
}


export default pool;