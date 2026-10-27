import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync,readFileSync} from 'node:fs';
if(existsSync('.env')) process.loadEnvFile('.env');
const {default:handler}=await import('../api/index.mjs');
const server=createServer(async(req,res)=>{try{await handler(req,res)}catch{res.statusCode=500;res.end('Erro interno')}}).listen(3001,'127.0.0.1');
const vite=spawn('node',['node_modules/vite/bin/vite.js',...process.argv.slice(2)],{stdio:'inherit',env:process.env});
const stop=()=>{vite.kill();server.close();};process.on('SIGTERM',stop);process.on('SIGINT',stop);
