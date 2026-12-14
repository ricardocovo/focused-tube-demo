import { constants, copyFileSync, lstatSync, statSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main() {
  const { values: { overwrite } } = parseArgs({
    options: { overwrite: { type: 'boolean', default: false } },
  });
  const { COPILOT_ROOT_PATH: rootPath, COPILOT_WORKSPACE_PATH: workspacePath } = process.env;
  if (!rootPath || !workspacePath) {
    return fail('Set COPILOT_ROOT_PATH and COPILOT_WORKSPACE_PATH before running this script.');
  }

  const source = path.resolve(rootPath, '.env');
  const destination = path.resolve(workspacePath, '.env');
  console.log(`Source: ${source}`);
  console.log(`Destination: ${destination}`);

  const destinationStats = lstatSync(destination, { bigint: true, throwIfNoEntry: false });
  if (!overwrite && (source === destination || destinationStats)) {
    return console.log('.env already present');
  }

  const sourceStats = statSync(source, { bigint: true, throwIfNoEntry: false });
  if (!sourceStats) {
    const message = 'No source .env found. Create it from .env.example.';
    return overwrite ? fail(message) : console.warn(message);
  }

  if (destinationStats && (!destinationStats.isFile() ||
    (sourceStats.dev === destinationStats.dev && sourceStats.ino === destinationStats.ino))) {
    return fail('Refusing to overwrite .env: destination is not a separate regular file.');
  }

  copyFileSync(source, destination, overwrite ? 0 : constants.COPYFILE_EXCL);
  console.log(destinationStats ? 'Overwrote worktree .env' : 'Copied .env');
}

main();
