/** Pupil login format: username "elijahd" (first name + surname initial), password "octopus27" (animal/object + 2 digits). */

export const PASSWORD_WORDS = [
  // animals
  "octopus", "badger", "falcon", "otter", "robin", "tiger", "panda", "dolphin", "penguin", "zebra",
  "koala", "puffin", "walrus", "turtle", "rabbit", "giraffe", "parrot", "lion", "hippo", "camel",
  "shark", "whale", "eagle", "fox", "owl", "beaver", "kitten", "puppy", "pony", "frog",
  // objects
  "rocket", "pencil", "teapot", "bucket", "guitar", "kettle", "ladder", "candle", "button", "rucksack",
  "trumpet", "jumper", "anchor", "basket", "crayon", "drum", "helmet", "lantern", "magnet", "pillow",
  "scooter", "tractor", "umbrella", "wellies", "yoyo", "kite", "spoon", "clock", "torch", "bicycle",
] as const;

export function randomInt(max: number) {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return (values[0] ?? 0) % max;
}

export function loginBase(firstName: string, lastName: string) {
  return `${firstName}${lastName.slice(0, 1)}`.toLowerCase().replace(/[^a-z0-9]/g, "") || "pupil";
}

export function simplePassword() {
  return `${PASSWORD_WORDS[randomInt(PASSWORD_WORDS.length)]}${randomInt(90) + 10}`;
}
