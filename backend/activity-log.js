// Activity Log: records every successful save, edit or delete made through the app, and every sign-in,
// with the person who really did it (the Director, even while using another account through Switch Account)
// and the account that was in use. Only the kind of action and which record are kept: never request contents
// or passwords. The Director reads the log on Data → Activity Log.

// [method, path pattern, record type, what was done, where the record number comes from]
// The record number comes from the address ('path' = first number, 'path2' = second number), the saved
// record returned by the server ('json:<field>'), the request ('body:<field>'), or a corrected record ('record').
const ROUTES=[
    ['POST',/^\/api\/login$/,'Account','Signed in',null],
    ['POST',/^\/api\/logout$/,'Account','Signed out',null],
    ['POST',/^\/api\/switch-account$/,'Account','Switched to another account','body:user_id'],
    ['POST',/^\/api\/return-to-admin$/,'Account','Returned to own account',null],
    ['POST',/^\/api\/users$/,'Login account','Added a login account','json:user_id'],
    ['PATCH',/^\/api\/users\/(\d+)$/,'Login account','Changed a login account','path'],
    ['DELETE',/^\/api\/users\/(\d+)$/,'Login account','Deleted a login account','path'],
    ['POST',/^\/api\/sales$/,'Sale','Authorised a sale','json:request_id'],
    ['POST',/^\/api\/purchases$/,'Purchase','Authorised a purchase','json:request_id'],
    ['POST',/^\/api\/production$/,'Production','Authorised production','json:request_id'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/complete$/,'Pending weighing','Recorded weighed quantities','path'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/cancel$/,'Pending weighing','Cancelled an authorisation','path'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/ordered-quantity$/,'Pending weighing','Changed the ordered quantity','path'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/finish$/,'Production','Finished a production day','path'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/reopen$/,'Production','Reopened a production day','path'],
    ['PATCH',/^\/api\/weighing-requests\/(\d+)\/batches\/(\d+)$/,'Production entry','Corrected a production entry','path2'],
    ['DELETE',/^\/api\/weighing-requests\/(\d+)\/batches\/(\d+)$/,'Production entry','Reversed a production entry','path2'],
    ['POST',/^\/api\/sales\/(\d+)\/payments$/,'Payment','Recorded a payment','json:payment_id'],
    ['POST',/^\/api\/sales\/(\d+)\/payments\/(\d+)\/reverse$/,'Payment','Reversed a payment','path2'],
    ['POST',/^\/api\/delivery-notes\/(\d+)\/driver$/,'Delivery note','Recorded the driver’s signature','path'],
    ['POST',/^\/api\/delivery-notes\/(\d+)\/buyer$/,'Delivery note','Confirmed the buyer’s weighing','path'],
    ['POST',/^\/api\/delivery-notes\/(\d+)\/approve$/,'Delivery note','Approved the buyer’s weight','path'],
    ['POST',/^\/api\/delivery-notes\/(\d+)\/return$/,'Delivery note','Returned the buyer’s weight for correction','path'],
    ['POST',/^\/api\/stock_counts$/,'Stock change','Recorded a stock change','json:count_id'],
    ['POST',/^\/api\/consumable-usage$/,'Daily usage','Recorded daily usage','json:count_id'],
    ['POST',/^\/api\/consumable-checks\/none$/,'Daily usage','Confirmed no usage today',null],
    ['POST',/^\/api\/expenses$/,'Expense','Added an expense','json:expense_id'],
    ['PATCH',/^\/api\/correction_edit$/,null,'Corrected a record','record'],
    ['DELETE',/^\/api\/correction_delete$/,null,'Deleted a record','record'],
    ['POST',/^\/api\/customers$/,'Customer','Added a customer','json:customer_id'],
    ['PATCH',/^\/api\/customers\/(\d+)$/,'Customer','Changed a customer','path'],
    ['POST',/^\/api\/suppliers$/,'Supplier','Added a supplier','json:supplier_id'],
    ['PATCH',/^\/api\/suppliers\/(\d+)$/,'Supplier','Changed a supplier','path'],
    ['POST',/^\/api\/employees$/,'Employee','Added an employee','json:employee_id'],
    ['POST',/^\/api\/employees\/(\d+)\/salary-history$/,'Employee','Changed a salary','path'],
    ['PATCH',/^\/api\/employees\/(\d+)\/status$/,'Employee','Changed employment status','path'],
    ['POST',/^\/api\/payroll\/generate$/,'Payroll','Prepared payroll',null],
    ['PATCH',/^\/api\/payroll\/(\d+)$/,'Payroll','Changed a payroll record','path'],
    ['POST',/^\/api\/prices$/,'Price','Set a price','json:price_id'],
    ['PATCH',/^\/api\/company$/,'Company details','Changed company details',null],
    ['POST',/^\/api\/purchases\/(\d+)\/kernel-tests$/,'Kernel sample test','Recorded a kernel sample test','path'],
    ['DELETE',/^\/api\/purchases\/(\d+)\/kernel-tests\/(\d+)$/,'Kernel sample test','Deleted a kernel sample test','path2'],
    ['POST',/^\/api\/legacy-links\/(\w+)\/(\d+)$/,'Older stock record','Linked older stock records','path2'],
    ['POST',/^\/api\/partners$/,'Partner','Added a partner','json:partner_id'],
    ['PATCH',/^\/api\/partners\/(\d+)$/,'Partner','Changed a partner','path'],
    ['DELETE',/^\/api\/partners\/(\d+)$/,'Partner','Archived or deleted a partner','path'],
    ['POST',/^\/api\/partners\/(\d+)\/jobs$/,'Partner job','Added a partner job','json:job_id'],
    ['PATCH',/^\/api\/partner-jobs\/(\d+)$/,'Partner job','Changed a partner job','path'],
    ['DELETE',/^\/api\/partner-jobs\/(\d+)$/,'Partner job','Deleted a partner job','path'],
    ['POST',/^\/api\/partner-jobs\/(\d+)\/payments$/,'Partner payment','Recorded a partner payment','json:payment_id'],
    ['DELETE',/^\/api\/partner-payments\/(\d+)$/,'Partner payment','Reversed a partner payment','path'],
    ['POST',/^\/api\/capital-assets$/,'Asset','Added an asset','json:asset_id'],
    ['PATCH',/^\/api\/capital-assets\/(\d+)$/,'Asset','Changed an asset','path'],
    ['DELETE',/^\/api\/capital-assets\/(\d+)$/,'Asset','Deleted an asset','path'],
    ['PUT',/^\/api\/sops$/,'SOP manual','Saved the SOP manual',null]
];
// Record types and the id field of each kind used by the Data page corrections.
const CORRECTION_KINDS={stock:['Stock change','count_id'],purchases:['Purchase','purchase_id'],sales:['Sale','sales_id'],
    production:['Production','production_id'],expenses:['Expense','expense_id']};
const WRITE_METHODS=new Set(['POST','PUT','PATCH','DELETE']);

// Works out the plain-words description of one request.
function describe(method,path,body,json) {
    const route=ROUTES.find(([routeMethod,pattern])=>routeMethod===method&&pattern.test(path));
    if(!route) {
        // A route added later without a description is still logged, in general words.
        const segment=(path.split('/')[2]||'record').replace(/[-_]/g,' ');
        const verb={POST:'Saved',PUT:'Saved',PATCH:'Changed',DELETE:'Deleted'}[method];
        return {type:segment.charAt(0).toUpperCase()+segment.slice(1),action:verb+' '+segment,id:(path.match(/\/(\d+)(?:\/|$)/)||[])[1]||null};
    }
    let [,pattern,type,action,source]=route;
    const match=path.match(pattern);
    let id=null;
    if(source==='path') id=match[1];
    else if(source==='path2') id=match[2];
    else if(source&&source.startsWith('json:')) id=json&&json[source.slice(5)];
    else if(source&&source.startsWith('body:')) id=body&&body[source.slice(5)];
    else if(source==='record') {
        const kind=CORRECTION_KINDS[body&&body.kind];
        type=kind?kind[0]:'Record';
        id=kind&&body.record?body.record[kind[1]]:null;
        action=(action==='Corrected a record'?'Corrected ':'Deleted ')+(kind?'a '+kind[0].toLowerCase()+' record':'a record');
    }
    return {type,action,id:id===undefined||id===null||id===''?null:String(id).slice(0,40)};
}

const {AsyncLocalStorage}=require('node:async_hooks');
const confirmed=action=>('Confirmed already recorded: '+action.charAt(0).toLowerCase()+action.slice(1)).slice(0,200);
const requestLog=new AsyncLocalStorage();
const INSERT_LOG=`INSERT INTO activity_log(user_id,acting_user_id,username,acting_username,action,record_type,record_id,method,path,production_weight_change,effective_date)
    VALUES($1,$2,(SELECT username FROM users WHERE user_id=$1),(SELECT username FROM users WHERE user_id=$2),$3,$4,$5,$6,$7,$9::jsonb,COALESCE($8::date,
        (SELECT COALESCE(b.movement_date,w.request_date) FROM weighing_requests w
         LEFT JOIN production_batches b ON b.request_id=w.request_id AND b.batch_id::text=split_part($7,'/',6)
         WHERE split_part($7,'/',3)='weighing-requests' AND w.request_id::text=split_part($7,'/',4)),
        (SELECT payment_date FROM sale_payments WHERE $4='Payment' AND payment_id::text=$5),
        (SELECT payment_date FROM partner_payments WHERE $4='Partner payment' AND payment_id::text=$5),
        (SELECT sales_date FROM sales WHERE $4='Delivery note' AND sales_id::text=$5),
        (SELECT purchase_date FROM purchases WHERE $4='Kernel sample test' AND purchase_id::text=split_part($7,'/',4)))) RETURNING log_id`;
// Use the date field for the operation that was actually performed.
const dateFields={
    'Stock change':'count_date','Daily usage':'usage_date','Sale':'sales_date','Purchase':'purchase_date',
    'Production':'production_date','Expense':'expense_date','Payment':'payment_date','Price':'effective_date',
    'Partner payment':'payment_date','Partner job':'job_date','Capital asset':'acquired_date','Salary':'effective_date',
    'Employee':'effective_date','Payroll':'payment_date'
};
function effectiveDate(body,entry,path) {
    const record=body?.record||body||{};
    let field=dateFields[entry.type];
    if(path.endsWith('/complete')) field='movement_date';
    else if(path==='/api/consumable-checks/none') field='check_date';
    else if(path.startsWith('/api/weighing-requests/')) return null;
    const date=record[field];
    if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date.startsWith('0000')) return null;
    const parsed=new Date(date+'T00:00:00Z');
    return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===date?date:null;
}
// Writes one entry in the caller's transaction when one is open.
function writeActivity(db,{userId,actingId,action,type,id,method,path,date=null}) {
    return db.query(INSERT_LOG,[userId,actingId||userId,action,type,id,method,String(path).slice(0,300),date,null]);
}

// Says what the entry is about, from the record as it stands now: who, which item, how much.
const number=value=>`rtrim(rtrim(to_char(${value},'FM999,999,999,999,999,990.00'),'0'),'.')`;
const kilos=(label,value)=>`CASE WHEN ${value}>0 THEN '${label} '||${number(value)}||' kg' END`;
const DETAIL=`CASE
    WHEN batch.batch_id IS NOT NULL THEN concat_ws(' · ',${kilos('Kernel issued','batch.kernel_used')},${kilos('PKO received','batch.pko_produced')},
        ${kilos('PKC received','batch.pkc_produced')},${kilos('Sludge received','batch.sludge_produced')},CASE WHEN batch.voided THEN 'reversed' END)
    WHEN job.request_type='Production' THEN NULLIF(concat_ws(' · ',${kilos('Kernel','job.kernel_used')},${kilos('PKO','job.pko_produced')},${kilos('PKC','job.pkc_produced')},${kilos('Sludge','job.sludge_produced')}),'')
    WHEN job.request_id IS NOT NULL THEN concat_ws(' · ',(SELECT name FROM customers WHERE customer_id=job.customer_id),(SELECT name FROM suppliers WHERE supplier_id=job.supplier_id),
        (SELECT name FROM items WHERE item_id=job.item_id),CASE WHEN job.ordered_quantity IS NOT NULL THEN 'ordered '||${number('job.ordered_quantity')} END,
        CASE WHEN job.quantity IS NOT NULL THEN 'weighed '||${number('job.quantity')} END)
    WHEN pay.payment_id IS NOT NULL THEN concat_ws(' · ','₦'||${number('pay.amount')},pay.payment_method,pay.receipt_number,
        (SELECT c.name FROM sales s JOIN customers c USING(customer_id) WHERE s.sales_id=pay.sales_id))
    WHEN l.record_type='Partner payment' THEN (SELECT concat_ws(' · ','₦'||${number('p.amount')},p.payment_method,sp.name) FROM partner_payments p JOIN partner_jobs j USING(job_id) JOIN service_partners sp USING(partner_id) WHERE p.payment_id::text=l.record_id)
    WHEN expense.expense_id IS NOT NULL THEN concat_ws(' · ',expense.category,expense.description,'₦'||${number('expense.amount_spent')})
    WHEN sale.sales_id IS NOT NULL THEN concat_ws(' · ',(SELECT name FROM customers WHERE customer_id=sale.customer_id),(SELECT name FROM items WHERE item_id=sale.item_id),${number('COALESCE(sale.factory_quantity,sale.quantity)')}||' dispatched')
    WHEN purchase.purchase_id IS NOT NULL THEN concat_ws(' · ',(SELECT name FROM suppliers WHERE supplier_id=purchase.supplier_id),(SELECT name FROM items WHERE item_id=purchase.item_id),${number('purchase.quantity_supplied')})
    WHEN stock.count_id IS NOT NULL AND l.before_values IS NULL AND l.after_values IS NULL THEN concat_ws(' · ',(SELECT name FROM items WHERE item_id=stock.item_id),
        CASE WHEN stock.received>0 THEN 'added '||${number('stock.received')} END,CASE WHEN stock.issued>0 THEN 'removed '||${number('stock.issued')} END,stock.adjustment_reason)
    WHEN l.record_type='Price' THEN (SELECT concat_ws(' · ',i.name,'₦'||${number('p.unit_price')}) FROM product_prices p JOIN items i USING(item_id) WHERE p.price_id::text=l.record_id)
    WHEN l.record_type='Customer' THEN (SELECT name FROM customers WHERE customer_id::text=l.record_id)
    WHEN l.record_type='Supplier' THEN (SELECT name FROM suppliers WHERE supplier_id::text=l.record_id)
    WHEN l.record_type='Employee' THEN (SELECT name FROM employees WHERE employee_id::text=l.record_id)
    WHEN l.record_type='Partner' THEN (SELECT name FROM service_partners WHERE partner_id::text=l.record_id) END`;

function registerActivityLog(app,pool,requireRole) {
    // A save made in a database transaction writes its log entry in that same transaction, just before COMMIT, so the
    // change, its record number and its entry are saved together or not at all. The record number is read from the rows
    // the transaction saved; a transaction that only found an earlier save is logged as a confirmation.
    // A save without a transaction is logged before its reply is sent.
    const connect=pool.connect.bind(pool);
    pool.connect=function(callback) {
        if(callback) return connect(callback);
        return connect().then(client=>{
            const context=requestLog.getStore();
            if(!context) return client;
            const query=client.query,release=client.release;
            client.query=function(text,...rest) {
                const sql=typeof text==='string'?text:text&&text.text;
                if(typeof rest[rest.length-1]==='function') return query.call(client,text,...rest);
                // A read-only transaction saves nothing, so it carries no log entry.
                if(/^\s*(BEGIN|START TRANSACTION)\b/i.test(sql||'')) client.readOnlyTransaction=/READ\s+ONLY/i.test(sql);
                if(!context.logged&&context.userId&&!client.readOnlyTransaction&&/^\s*COMMIT\s*;?\s*$/i.test(sql||'')) {
                    const entry=describe(context.method,context.path,context.body,context.field?{[context.field]:context.savedId??context.foundId}:null);
                    if(context.field&&context.savedId==null&&context.foundId!=null) entry.action=confirmed(entry.action);
                    return query.call(client,INSERT_LOG,[context.userId,context.actingId,entry.action,entry.type,entry.id,context.method,context.path.slice(0,300),effectiveDate(context.body,entry,context.path),context.locals.productionWeightChange||null])
                        .then(result=>query.call(client,text,...rest).then(done=>{
                            Object.assign(context,{logged:true,logId:result.rows[0].log_id,loggedAction:entry.action,loggedId:entry.id});return done;}));
                }
                const pending=query.call(client,text,...rest);
                // Remember the record number from the rows saved (or found) in this transaction.
                if(context.field&&pending&&typeof pending.then==='function') pending.then(result=>{
                    const id=result&&result.rows&&result.rows[0]&&result.rows[0][context.field];
                    if(id==null) return;
                    if(result.command==='INSERT'||result.command==='UPDATE') context.savedId=id; else context.foundId??=id;
                },()=>{});
                return pending;
            };
            client.release=function(...args) {
                client.query=query;client.release=release;delete client.readOnlyTransaction;
                return release.apply(client,args);
            };
            return client;
        });
    };
    app.use('/api',function(req,res,next) {
        if(!WRITE_METHODS.has(req.method)) return next();
        const path=req.originalUrl.split('?')[0];
        // Sign-in is logged by the sign-in route once its session is saved, whatever the form of reply.
        if(req.method==='POST'&&path==='/api/login') return next();
        const route=ROUTES.find(([routeMethod,pattern])=>routeMethod===req.method&&pattern.test(path));
        const field=route&&route[4]&&route[4].startsWith('json:')?route[4].slice(5):null;
        const context={method:req.method,path,body:req.body,locals:res.locals,field,savedId:null,foundId:null,
            userId:req.session&&(req.session.admin_user_id||req.session.user_id)||null,actingId:req.session&&req.session.user_id||null,logged:false,logId:null};
        const sendJson=res.json.bind(res);
        let replied=false;
        res.json=function(value) {
            if(replied||res.statusCode>=400) return sendJson(value);
            replied=true;
            const userId=context.userId||(req.session&&(req.session.admin_user_id||req.session.user_id))||null;
            const actingId=context.actingId||(req.session&&req.session.user_id)||userId;
            if(!userId) return sendJson(value);
            const entry=describe(req.method,path,req.body,value);
            if(value&&value.already_saved) entry.action=confirmed(entry.action);
            // Already saved with its transaction; corrected afterwards only in the rare case the reply says otherwise.
            if(context.logged&&entry.action===context.loggedAction&&(entry.id==null||entry.id===context.loggedId)) return sendJson(value);
            const write=context.logged
                ? pool.query('UPDATE activity_log SET action=$2,record_id=COALESCE($3,record_id) WHERE log_id=$1',[context.logId,entry.action,entry.id])
                : writeActivity(pool,{userId,actingId,action:entry.action,type:entry.type,id:entry.id,method:req.method,path,date:effectiveDate(context.body,entry,context.path)});
            write.catch(error=>console.error('Could not write the activity log:',error.message)).finally(()=>sendJson(value));
            return res;
        };
        requestLog.run(context,next);
    });

    // The Director's view, newest first, 100 at a time, filtered by person, record type and Lagos-time dates.
    app.get('/api/activity-log',requireRole(['admin']),async function(req,res) {
        const offset=Math.max(Number.parseInt(req.query.offset,10)||0,0);
        const person=Number.parseInt(req.query.user,10)||null;
        const type=req.query.type?String(req.query.type).slice(0,60):null;
        const day=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value):null;
        try {
            const rows=(await pool.query(`SELECT l.log_id,to_char(l.occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') AS occurred_at,
                    l.user_id,l.acting_user_id,COALESCE(u.username,l.username) AS username,COALESCE(a.username,l.acting_username) AS acting_username,
                    l.action,l.record_type,l.record_id,to_char(l.effective_date,'YYYY-MM-DD') AS effective_date,
                    to_char(COALESCE(batch.movement_date,job.request_date,pay.payment_date,
                        sale.sales_date,purchase.purchase_date,expense.expense_date,stock.count_date),'YYYY-MM-DD') AS linked_date,
                    ${DETAIL} AS detail, original.production_weight_change,
                    job.request_type,job.request_id,l.before_values,l.after_values,l.backfilled,bi.name AS before_item,ai.name AS after_item
                FROM activity_feed l
                LEFT JOIN activity_log original USING(log_id)
                LEFT JOIN weighing_requests job ON job.request_id::text=CASE
                    WHEN split_part(original.path,'/',3)='weighing-requests' THEN split_part(original.path,'/',4)
                    WHEN original.path IN ('/api/sales','/api/purchases','/api/production') THEN l.record_id END
                LEFT JOIN production_batches batch ON batch.request_id=job.request_id AND (batch.batch_id::text=split_part(original.path,'/',6)
                    -- A new entry and its log row are saved together, so they carry the same time.
                    OR (original.path LIKE '/api/weighing-requests/%/complete' AND batch.created_at=original.occurred_at))
                LEFT JOIN sale_payments pay ON l.record_type='Payment' AND pay.payment_id::text=l.record_id
                LEFT JOIN sales sale ON (l.record_type='Delivery note' OR (l.record_type='Sale' AND original.path LIKE '/api/correction_%')) AND sale.sales_id::text=l.record_id
                LEFT JOIN purchases purchase ON l.record_type='Purchase' AND original.path LIKE '/api/correction_%' AND purchase.purchase_id::text=l.record_id
                LEFT JOIN expenses expense ON l.record_type='Expense' AND expense.expense_id::text=l.record_id
                LEFT JOIN stock_counts stock ON l.record_type IN ('Stock change','Daily usage') AND stock.count_id::text=l.record_id
                LEFT JOIN items bi ON bi.item_id=(l.before_values->>'item_id')::int
                LEFT JOIN items ai ON ai.item_id=(l.after_values->>'item_id')::int
                LEFT JOIN users u ON u.user_id=l.user_id
                LEFT JOIN users a ON a.user_id=l.acting_user_id
                WHERE ($1::integer IS NULL OR l.user_id=$1)
                  AND ($2::text IS NULL OR l.record_type=$2)
                  AND ($3::date IS NULL OR (l.occurred_at AT TIME ZONE 'Africa/Lagos')::date>=$3::date)
                  AND ($4::date IS NULL OR (l.occurred_at AT TIME ZONE 'Africa/Lagos')::date<=$4::date)
                ORDER BY l.occurred_at DESC,l.log_id DESC LIMIT 101 OFFSET $5`,
                [person,type,day(req.query.from),day(req.query.to),offset])).rows;
            const result={rows:rows.slice(0,100),more:rows.length>100};
            if(offset===0) {
                result.people=(await pool.query(`SELECT DISTINCT l.user_id,COALESCE(u.username,l.username) AS username
                    FROM activity_feed l LEFT JOIN users u ON u.user_id=l.user_id WHERE l.user_id IS NOT NULL ORDER BY 2`)).rows;
                result.types=(await pool.query('SELECT DISTINCT record_type FROM activity_feed ORDER BY 1')).rows.map(row=>row.record_type);
            }
            return res.json(result);
        } catch(error) {
            console.error(error);
            return res.status(500).json({err:'Could not load the activity log.'});
        }
    });
}

module.exports={registerActivityLog,describe,writeActivity};
