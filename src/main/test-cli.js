#!/usr/bin/env node

/**
 * test-cli.js
 *
 * Command-line interface to test the core duplication and renaming logic.
 * Run with: node src/main/test-cli.js <source-file> <count> <pattern> [output-dir]
 *
 * Examples:
 *   node src/main/test-cli.js photo.jpg 5 "{base}_{seq:001}"
 *   node src/main/test-cli.js document.pdf 10 "{base}_copy_{seq:003|start=7|step=2}" ./output
 *   node src/main/test-cli.js --undo ./output
 */

const path = require('path');
const { duplicateFile, renameFiles } = require('./core/duplicator');
const { generateNames, validatePattern } = require('./core/renamer');
const { validateNames } = require('./core/validator');
const { createManifest, writeManifest, undoOperation, getManifestSummary } = require('./core/manifest');

// === CLI ARGUMENT PARSING ===

const args = process.argv.slice(2); // Remove 'node' and script name

// Check for undo command
if (args[0] === '--undo') {
  const undoDir = args[1] || process.cwd();
  runUndo(undoDir);
} else if (args[0] === '--help' || args.length < 3) {
  printHelp();
  process.exit(0);
} else {
  // Normal duplication mode
  const sourceFile = path.resolve(args[0]);
  const count = parseInt(args[1], 10);
  const pattern = args[2];
  const outputDir = args[3] ? path.resolve(args[3]) : path.dirname(sourceFile);

  runDuplication(sourceFile, count, pattern, outputDir);
}

// === MAIN FUNCTIONS ===

/**
 * Runs the duplication workflow.
 */
async function runDuplication(sourceFile, count, pattern, outputDir) {
  console.log('=== File Dupe CLI Test ===\n');
  console.log(`Source:  ${sourceFile}`);
  console.log(`Count:   ${count}`);
  console.log(`Pattern: ${pattern}`);
  console.log(`Output:  ${outputDir}\n`);

  try {
    // Step 1: Validate pattern
    console.log('Step 1: Validating pattern...');
    const patternValidation = validatePattern(pattern);
    if (!patternValidation.valid) {
      console.error(`❌ Invalid pattern: ${patternValidation.error}`);
      process.exit(1);
    }
    if (patternValidation.warning) {
      console.warn(`⚠️  Warning: ${patternValidation.warning}`);
    }
    console.log('✅ Pattern is valid\n');

    // Step 2: Generate names
    console.log('Step 2: Generating file names...');
    const names = generateNames(sourceFile, count, pattern);
    console.log(`Generated ${names.length} names:\n`);
    names.forEach((name, i) => console.log(`  ${i + 1}. ${name}`));
    console.log();

    // Step 3: Validate names
    console.log('Step 3: Validating file names...');
    const validationResults = await validateNames(names, outputDir);

    let hasErrors = false;
    let hasWarnings = false;

    validationResults.forEach(result => {
      if (result.status === 'error') {
        hasErrors = true;
        console.error(`  ❌ ${result.name}`);
        result.errors.forEach(err => console.error(`     - ${err}`));
      } else if (result.status === 'warning') {
        hasWarnings = true;
        console.warn(`  ⚠️  ${result.name}`);
        result.warnings.forEach(warn => console.warn(`     - ${warn}`));
      } else {
        console.log(`  ✅ ${result.name}`);
      }
    });

    if (hasErrors) {
      console.error('\n❌ Validation failed. Cannot proceed with duplication.\n');
      process.exit(1);
    }

    if (hasWarnings) {
      console.warn('\n⚠️  Warnings found, but proceeding with duplication...\n');
    } else {
      console.log('\n✅ All names validated successfully\n');
    }

    // Step 4: Duplicate files to temp names
    console.log('Step 4: Duplicating source file...');
    const tempPaths = await duplicateFile(sourceFile, count, outputDir);
    console.log(`✅ Created ${tempPaths.length} temporary copies\n`);

    // Step 5: Prepare rename operations
    console.log('Step 5: Renaming files...');
    const renameOps = tempPaths.map((tempPath, i) => ({
      tempPath,
      finalPath: path.join(outputDir, names[i])
    }));

    const finalPaths = await renameFiles(renameOps);
    console.log(`✅ Renamed ${finalPaths.length} files\n`);

    // Step 6: Write manifest
    console.log('Step 6: Writing manifest for undo...');
    const manifest = createManifest(sourceFile, finalPaths, pattern);
    const manifestPath = await writeManifest(outputDir, manifest);
    console.log(`✅ Manifest written to: ${manifestPath}\n`);

    // Success summary
    console.log('=== SUCCESS ===');
    console.log(`Created ${finalPaths.length} files in ${outputDir}`);
    console.log(`To undo: node src/main/test-cli.js --undo "${outputDir}"\n`);

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}\n`);
    process.exit(1);
  }
}

/**
 * Runs the undo workflow.
 */
async function runUndo(outputDir) {
  console.log('=== Undo Operation ===\n');
  console.log(`Directory: ${outputDir}\n`);

  try {
    // Check if manifest exists
    const summary = await getManifestSummary(outputDir);
    if (!summary) {
      console.error('❌ No manifest found in directory. Nothing to undo.\n');
      process.exit(1);
    }

    console.log('Found operation to undo:');
    console.log(`  Timestamp: ${new Date(summary.timestamp).toLocaleString()}`);
    console.log(`  Source:    ${summary.sourceFile}`);
    console.log(`  Pattern:   ${summary.pattern}`);
    console.log(`  Files:     ${summary.count}\n`);

    // Perform undo
    console.log('Deleting files...');
    const result = await undoOperation(outputDir);

    if (result.failedCount > 0) {
      console.warn(`\n⚠️  Partial success: ${result.deletedCount} deleted, ${result.failedCount} failed\n`);
      result.errors.forEach(err => console.error(`  - ${err}`));
    } else {
      console.log(`\n✅ Successfully deleted ${result.deletedCount} files\n`);
    }

  } catch (error) {
    console.error(`\n❌ Error: ${error.message}\n`);
    process.exit(1);
  }
}

/**
 * Prints help message.
 */
function printHelp() {
  console.log(`
File Dupe CLI Test Tool

Usage:
  node src/main/test-cli.js <source-file> <count> <pattern> [output-dir]
  node src/main/test-cli.js --undo <output-dir>
  node src/main/test-cli.js --help

Arguments:
  <source-file>  Path to the file to duplicate
  <count>        Number of duplicates to create
  <pattern>      Naming pattern with tokens (e.g., "{base}_{seq:001}")
  [output-dir]   Optional output directory (defaults to source file's directory)

Tokens:
  {base}         Original filename without extension
  {ext}          File extension
  {seq:003}      Sequence number with zero-padding
  {date:YYYY-MM-DD}  Current date
  {time:HHmm}    Current time
  {rand:5}       Random 5-character string

Examples:
  node src/main/test-cli.js photo.jpg 5 "{base}_{seq:001}"
  node src/main/test-cli.js doc.pdf 10 "{base}_copy_{seq:003|start=7|step=2}" ./output
  node src/main/test-cli.js --undo ./output
`);
}
