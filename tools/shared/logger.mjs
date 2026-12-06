export function info(message) {
  console.log(message);
}

export function error(message) {
  console.error(message);
}

export function errorList(items) {
  for (const item of items) console.error(`- ${item}`);
}
