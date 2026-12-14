import {createCipheriv, pbkdf2Sync, randomBytes} from 'node:crypto';
import {readFile, rename, writeFile} from 'node:fs/promises';

// Only this explicit command needs the original photographs or a password.
const password = process.env.LETTER_PASSWORD;
if (!password) throw Error('Set LETTER_PASSWORD before running npm run seal.');

const source = path => new URL(path, import.meta.url);
let markup = await readFile(source('src/notes.html'), 'utf8');
const images = [...markup.matchAll(/src="(src\/notes\/[a-z-]+\.jpg)"/g)];
if (images.length !== 13) throw Error('Expected the complete set of 13 pictures.');
for (const [, path] of images) {
  const image = await readFile(source(path), 'base64');
  if (!image) throw Error('Empty picture in the letter.');
  markup = markup.replace(path, 'data:image/jpeg;base64,' + image);
}

const salt = randomBytes(16);
const iv = randomBytes(12);
const key = pbkdf2Sync(password, salt, 600000, 32, 'sha256');
const cipher = createCipheriv('aes-256-gcm', key, iv);
const payload = Buffer.concat([
  salt, iv, cipher.update(markup, 'utf8'), cipher.final(), cipher.getAuthTag()
]);
const temp = source('src/letter.tmp.sealed');
await writeFile(temp, payload.toString('base64'));
await rename(temp, source('src/letter.sealed'));
