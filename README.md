# Password Cracking Race

https://github.com/user-attachments/assets/ea35ac40-bfb1-4017-bcfd-5a02f70700f6

[![A roll of yellow paper tape knocks down password cards one after another while the guess counter runs into the billions](docs/race.webp)](https://quentin-drucker.github.io/password-cracking-race/trailer.mp4)

**[Play it in your browser](https://quentin-drucker.github.io/password-cracking-race/)** · [Watch the trailer in full quality](https://quentin-drucker.github.io/password-cracking-race/trailer.mp4)

See why length wins. Your graphics card tries billions of made-up passwords, and every guess is one millimeter of paper tape unrolling across a cutting mat: past the Eiffel Tower, around the Earth, on toward the Moon.

## What you can do

- **Start the race.** The page makes up random lowercase passwords, keeps only their SHA-256 hashes for the search, and tries every possibility, shortest first. A card shows its password when it is found, and falls when every password of that length has been tried.
- **Roll the tape ahead.** Drag the roll, or use the slider, to see how long the rest would take at your computer's own measured speed.
- **Change your pink card.** Make it longer or shorter, or build it from other characters, random words, or a word and a year.
- **Change who is guessing.** Compare this computer with an eight-card cracking rig, and with the same rig against a slow password hash.

Drag the mat or scroll to look around. There is nowhere to type a password, on purpose.

## How it works

- `src/engine.js` writes a WebGPU compute shader with all 64 SHA-256 rounds laid out in a row. It runs in short batches of about 12 milliseconds so the page stays smooth. Browsers without WebGPU use one processor core, which reaches fewer letters. Add `?cpu` to the address to try that.
- `src/search.js` holds the counting, a plain JavaScript SHA-256, and the wording of large numbers.
- `src/scene.js` and `src/models.js` build the mat, tape and paper models in Three.js. `src/sound.js` makes the sounds. There are no image, model or audio files.

Times are for trying every possibility on a stolen list of hashes; on average a password falls halfway. The rig is eight RTX 4090 cards at published hashcat speeds, rounded: 22 billion SHA-256 guesses a second each, and bcrypt at work factor 10 scaled from 180,000 a second at work factor 5.

## Run it

```
npm install
npm run dev
npm test
```
