// Preserve the production protocol entry point and exit if its Godot owner dies.
const owner = Number(process.argv.splice(2, 1)[0]);
if (!Number.isInteger(owner) || owner <= 0) throw Error('The race companion has no Godot owner.');
function checkOwner() {
  try { process.kill(owner, 0); }
  catch (error) {
    if (error.code === 'ESRCH') process.exit();
    else throw error;
  }
}
checkOwner();
setInterval(checkOwner, 500).unref();
await import('../bnt/scripts/godot/race-companion.mjs');
