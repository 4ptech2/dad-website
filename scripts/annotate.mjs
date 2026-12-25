/** On GitHub, shows a problem at the top of the run, and beside the line it is about if there is one. */
export function annotate(message, { level = 'error', file, line, title }) {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  const details = Object.entries({ file, line, title })
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}=${value}`)
    .join(',');
  console.log(`::${level} ${details}::${message.replaceAll('%', '%25').replaceAll('\n', '%0A')}`);
}
