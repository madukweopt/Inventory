// The database connection pool shared by the whole server. Moved from server.js unchanged.
const { Pool }=require("pg");

// Connect by hostname so Node can try the database host's available addresses.
// A query takes about 40 ms but opening a connection is slower, so idle connections are kept for
// 4 minutes (pg's default is 10 seconds) and pages opened after a short pause do not wait to reconnect.
// They are closed before Neon pauses the database (after about 5 idle minutes), because a paused
// database or a sleeping phone drops them silently and requests on a dead connection fail.
// No connections are forced to stay open, so after a long pause the next request opens fresh ones.
const pool=new Pool({
	connectionString: process.env.DATABASE_URL,
	ssl: require('./database-ssl').databaseSsl(),
	idleTimeoutMillis: 4*60*1000,
	keepAlive: true,
	keepAliveInitialDelayMillis: 10000,
	connectionTimeoutMillis: 30000
});

// Handles unexpected database pool errors.
pool.on("error",function(err) {
	console.error("Database connection error:",err.message);
});

// Runs fn(client) in one transaction. Saves made this way write their Activity Log entry in the same transaction.
async function transaction(fn) {
	const client=await pool.connect();
	try {
		await client.query('BEGIN');
		const result=await fn(client);
		await client.query('COMMIT');
		return result;
	} catch(error) {
		await client.query('ROLLBACK').catch(()=>{});
		throw error;
	} finally { client.release(); }
}

module.exports={pool,transaction};
