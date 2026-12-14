import {createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes} from 'node:crypto';
import {readFile, readdir, rename, writeFile} from 'node:fs/promises';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {extname} from 'node:path';

const file = path => new URL(path, import.meta.url);
const derive = (password, salt) => pbkdf2Sync(password, salt, 600000, 32, 'sha256');

async function secret(label, variable) {
  if (!process.stdin.isTTY) {
    if (!process.env[variable]) throw Error('Missing ' + variable);
    return process.env[variable];
  }
  // Keep passwords out of terminal scrollback and shell history.
  const muted = new Writable({write(chunk, encoding, done) { done(); }});
  const rl = createInterface({input: process.stdin, output: muted, terminal: true});
  process.stdout.write(label + ': ');
  try {
    const value = await rl.question('');
    if (!value.trim()) throw Error('Enter a password.');
    return value;
  } finally {
    rl.close();
    process.stdout.write('\n');
  }
}

async function originalCards() {
  let markup = await readFile(file('src/notes.html'), 'utf8');
  const images = [...markup.matchAll(/src="(src\/notes\/[a-z-]+\.jpg)"/g)];
  if (images.length !== 13) throw Error('Expected the original 13 pictures.');
  for (const [, path] of images) {
    const image = await readFile(file(path), 'base64');
    if (!image) throw Error('Empty picture in the letter.');
    markup = markup.replace(path, 'data:image/jpeg;base64,' + image);
  }
  return markup;
}

async function customCards() {
  const types = new Map([['.jpg','jpeg'],['.jpeg','jpeg'],['.png','png'],['.webp','webp'],['.gif','gif']]);
  const folder = file('my-pictures/');
  const files = (await readdir(folder, {withFileTypes:true}))
    .filter(entry => entry.isFile() && types.has(extname(entry.name).toLowerCase()))
    .map(entry => entry.name).sort((a,b) => a.localeCompare(b,'en',{numeric:true}));
  if (!files.length) throw Error('Add pictures to my-pictures/ first.');
  const cards = [];
  for (const name of files) {
    const type = types.get(extname(name).toLowerCase());
    const data = await readFile(new URL(encodeURIComponent(name),folder),'base64');
    if (!data) throw Error('Empty picture: ' + name);
    cards.push('<span><img alt="Picture ' + (cards.length+1) + '" src="data:image/' + type + ';base64,' + data + '"></span>');
  }
  // The viewer takes the top card from the end of the stack.
  return cards.reverse().join('\n');
}

async function existingCards() {
  const password = await secret('Current password','LETTER_PASSWORD');
  const data = await readFile(file('docs/letter.sealed'),'utf8');
  const bytes = Buffer.from(data,'base64');
  const key = derive(password,bytes.subarray(0,16));
  const cipher = createDecipheriv('aes-256-gcm',key,bytes.subarray(16,28));
  cipher.setAuthTag(bytes.subarray(-16));
  try {
    return Buffer.concat([cipher.update(bytes.subarray(28,-16)),cipher.final()]).toString();
  } catch {
    throw Error('Incorrect password or damaged letter. Nothing changed.');
  }
}

async function save(path, payload) {
  const temp = file(path + '/letter.tmp.sealed');
  await writeFile(temp,payload.toString('base64'));
  await rename(temp,file(path + '/letter.sealed'));
}

const mode = process.argv[2];
if (mode && !['password','pictures'].includes(mode)) throw Error('Unknown letter command');
const markup = mode === 'pictures' ? await customCards() :
  mode === 'password' ? await existingCards() : await originalCards();
const password = mode ? await secret('New password','NEW_LETTER_PASSWORD') : process.env.LETTER_PASSWORD;
if (!password) throw Error('Set LETTER_PASSWORD before running npm run seal.');
if (mode && process.stdin.isTTY && password !== await secret('Repeat new password'))
  throw Error('Passwords do not match. Nothing changed.');

const salt = randomBytes(16);
const iv = randomBytes(12);
const cipher = createCipheriv('aes-256-gcm',derive(password,salt),iv);
const payload = Buffer.concat([salt,iv,cipher.update(markup,'utf8'),cipher.final(),cipher.getAuthTag()]);
await save('src',payload);
if (mode) {
  await save('docs',payload);
  console.log('Letter updated locally. Preview with npm start before pushing docs/letter.sealed.');
}
