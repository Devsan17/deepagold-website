const readline = require('node:readline');
const { stdin, stdout } = require('node:process');
const { MongoClient } = require('mongodb');
const { hash } = require('bcryptjs');

function promptSecret(label) {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this command from an interactive terminal.'));
      return;
    }

    let value = '';
    const cleanup = () => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const character of chunk.toString('utf8')) {
        if (character === '\u0003') {
          cleanup();
          reject(new Error('Password reset cancelled.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (character === '\u0008' || character === '\u007f') {
          value = Array.from(value).slice(0, -1).join('');
        } else if (character >= ' ') {
          value += character;
        }
      }
    };

    stdout.write(label);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main() {
  const prompt = readline.createInterface({ input: stdin, output: stdout });
  const enteredUsername = await new Promise((resolve) => {
    prompt.question('Admin username [admin]: ', resolve);
  });
  const username = enteredUsername.trim() || 'admin';
  prompt.close();

  const password = await promptSecret('New password (input hidden): ');
  const confirmation = await promptSecret('Confirm new password (input hidden): ');
  if (password !== confirmation) {
    throw new Error('Passwords do not match.');
  }
  if (Buffer.byteLength(password, 'utf8') < 12) {
    throw new Error('Use a password with at least 12 characters.');
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Use a password no longer than 72 UTF-8 bytes.');
  }

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Check .env.');
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const database = client.db(process.env.MONGODB_DB_NAME || 'deepa_gold');
    const result = await database.collection('admins').updateOne(
      { username },
      { $set: { password: await hash(password, 12) } },
    );
    if (result.matchedCount !== 1) {
      throw new Error(`No admin account found for username "${username}".`);
    }
    stdout.write(`Password reset for "${username}".\n`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  stdout.write(`${error.message}\n`);
  process.exitCode = 1;
});
