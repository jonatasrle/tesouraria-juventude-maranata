import {randomUUID,createHash} from 'node:crypto';
import {configured,cookies,verify,sign,roleFor,checkMutation,beginLogin,finishLogin,cookie} from '../server/auth.mjs';
import {initialize as realInitialize,readStore as realReadStore,writeChanges as realWriteChanges,changeViewer as realChangeViewer} from '../server/sheets.mjs';
import {schemas,normalize,validateBase,report,planImport} from '../src/domain.mjs';
import {buildWorkbook} from '../server/workbook.mjs';
const fail=(status,message)=>Object.assign(Error(message),{status});
const digest=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const json=(res,status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(data));};
async function body(req){if(req.body&&typeof req.body==='object'){if(Buffer.byteLength(JSON.stringify(req.body))>2_500_000)throw fail(413,'Arquivo grande demais. Importe em lotes menores.');return req.body;}let raw=typeof req.body==='string'?req.body:'';if(!raw)for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>2_500_000)throw fail(413,'Arquivo grande demais. Importe em lotes menores.');}try{return JSON.parse(raw||'{}')}catch{throw fail(400,'Dados inválidos.')}}
export function createHandler(deps={}){
const {initialize=realInitialize,readStore=realReadStore,writeChanges=realWriteChanges,changeViewer=realChangeViewer}=deps;
return async function handler(req,res){res.setHeader('Cache-Control','no-store, private');res.setHeader('X-Content-Type-Options','nosniff');try{
 const url=new URL(req.url,'http://local');const route=String(url.searchParams.get('path')||url.pathname.replace(/^\/api\/?/,'')).replace(/^\/+|\/+$/g,'');
 if(route==='health')return json(res,200,{configured:configured()});
 if(!configured())throw fail(503,'Conecte o Google e configure o administrador para ativar a base real.');
 if(route==='auth/login'&&req.method==='GET')return await beginLogin(res);
 if(route==='auth/callback'&&req.method==='GET')return await finishLogin(req,res,url,async()=>(await readStore()).viewers);
 const identity=await verify(cookies(req).jv_session);if(!identity)throw fail(401,'Entre com sua conta Google para continuar.');
 // A role vem da configuração e da planilha atual, nunca do navegador ou de uma sessão antiga.
 let store;let role=roleFor(identity,[]);if(role!=='admin'){store=await readStore();role=roleFor(identity,store.viewers);}if(!role)throw fail(403,'Seu acesso não está autorizado.');
 const user={email:identity.email,name:identity.name,sub:identity.sub,role,csrf:identity.csrf};
 if(!['GET','HEAD'].includes(req.method)){checkMutation(req,identity);if(route==='auth/logout'){res.setHeader('Set-Cookie',cookie('jv_session','',0));return json(res,200,{ok:true});}if(role!=='admin')throw fail(403,'Somente o tesoureiro pode alterar ou exportar a base.');}
 if(route==='session'&&req.method==='GET')return json(res,200,{user});
 if(!['data','export','save','viewers','import/preview','import/commit','initialize'].includes(route))throw fail(404,'Página não encontrada.');
 if(['export','save','viewers','import/preview','import/commit','initialize'].includes(route)&&role!=='admin')throw fail(403,'Acesso exclusivo do tesoureiro.');
 if(route==='initialize'){if(req.method!=='POST')throw fail(405,'Método não permitido.');await initialize();return json(res,200,{ok:true});}
 store ||= await readStore();
 if(route==='data'&&req.method==='GET'){const from=url.searchParams.get('from')||new Date().toISOString().slice(0,4)+'-01-01',to=url.searchParams.get('to')||new Date().toISOString().slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(from)||!/^\d{4}-\d{2}-\d{2}$/.test(to)||from>to||Number(to.slice(0,4))-Number(from.slice(0,4))>9)throw fail(400,'Escolha um período válido, de até dez anos.');return json(res,200,{report:report(store.base,from,to),...(role==='admin'?{base:store.base,viewers:store.viewers,audit:store.audit.slice(-100).reverse()}:{}),syncedAt:new Date().toISOString()});}
 if(route==='export'&&req.method==='GET'){const buffer=await buildWorkbook(store.base,store.audit,url.searchParams.get('template')==='1');res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="Juventude_${url.searchParams.get('template')?'Modelo':'Backup'}_${new Date().toISOString().slice(0,10)}.xlsx"`);res.statusCode=200;return res.end(Buffer.from(buffer));}
 if(req.method!=='POST')throw fail(405,'Método não permitido.');const data=await body(req);
 if(route==='save'){if(!schemas[data.entity])throw fail(400,'Cadastro inválido.');const row=normalize(data.entity,data.row||{});if(!row.id)row.id=randomUUID();const old=store.base[data.entity].find(r=>r.id===row.id);if(old&&Number(data.row.version)!==Number(old.version))throw fail(409,'Este registro mudou. Atualize a página antes de salvar.');const candidate=structuredClone(store.base);if(old)candidate[data.entity]=candidate[data.entity].map(r=>r.id===row.id?row:r);else candidate[data.entity].push(row);const errors=validateBase(candidate);if(errors.length)throw fail(400,errors.slice(0,8).join('\n'));await writeChanges(store,[{entity:data.entity,row}],identity.email);return json(res,200,{ok:true});}
 if(route==='viewers'){const email=String(data.email||'').trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email===process.env.ADMIN_EMAIL.toLowerCase())throw fail(400,'Informe o e-mail de outra pessoa.');await changeViewer(store,email,data.active===true,identity.email);return json(res,200,{ok:true});}
 if(route.startsWith('import/')){const incoming=data.incoming;if(!incoming||typeof incoming!=='object')throw fail(400,'Arquivo inválido.');for(const [k,rows] of Object.entries(incoming))if(!schemas[k]||!Array.isArray(rows))throw fail(400,'Formato de importação inválido.');if(Object.values(incoming).reduce((n,x)=>n+x.length,0)>5000)throw fail(400,'Limite de 5.000 linhas por importação.');
  if(route==='import/preview'){const resolved=Object.fromEntries(Object.entries(incoming).map(([k,rows])=>[k,rows.map(r=>({...r,id:r.id||randomUUID()}))]));const plan=planImport(store.base,resolved,data.mode);const token=plan.errors.length?null:await sign({baseHash:digest(store.base),inputHash:digest(resolved),mode:data.mode},'5m','import');return json(res,200,{incoming:resolved,token,stats:plan.stats,errors:plan.errors.slice(0,100),changes:plan.changes.map(c=>({entity:c.entity,kind:c.kind,before:c.before||null,after:c.row}))});}
  const token=await verify(data.token,'import');if(!token||token.baseHash!==digest(store.base)||token.inputHash!==digest(incoming)||token.mode!==data.mode)throw fail(409,'A prévia expirou ou a base mudou. Gere outra prévia antes de importar.');const plan=planImport(store.base,incoming,data.mode);if(plan.errors.length)throw fail(400,plan.errors.join('\n'));await writeChanges(store,plan.changes,identity.email);return json(res,200,{ok:true,stats:plan.stats});}
 throw fail(404,'Operação não encontrada.');
 }catch(error){const status=error.status||500;const message=status<500||status===503||status===502?error.message:'Não foi possível concluir. Tente novamente.';if(req.url?.includes('callback')){res.setHeader('Set-Cookie',cookie('jv_oauth','',0));res.statusCode=302;res.setHeader('Location','/?authError='+encodeURIComponent(message));return res.end();}return json(res,status,{error:message});}}
}
export default createHandler();
