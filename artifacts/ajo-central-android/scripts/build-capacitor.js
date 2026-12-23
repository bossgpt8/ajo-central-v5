const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const source = path.join(projectRoot, 'public');
const output = path.join(projectRoot, 'www');

if (!fs.existsSync(path.join(source, 'index.html'))) {
  throw new Error('Capacitor shell is missing public/index.html');
}

fs.rmSync(output, { recursive: true, force: true });
fs.cpSync(source, output, { recursive: true });

for (const image of ['community-hero.jpg', 'offline-hero.jpg']) {
  const imagePath = path.join(projectRoot, 'assets', 'images', image);
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Capacitor shell is missing assets/images/${image}`);
  }
  fs.copyFileSync(imagePath, path.join(output, image));
}

function directorySize(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).reduce((total, entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isFile()) return total + fs.statSync(entryPath).size;
    return entry.isDirectory() ? total + directorySize(entryPath) : total;
  }, 0);
}

console.log(
  `Prepared ${path.relative(projectRoot, output)} (${(directorySize(output) / 1024).toFixed(1)} KB).`,
);
