export interface MorseEntry {
  code: string;
  char: string;
  category: 'letter' | 'number' | 'punctuation';
  example: string;
}

export const MORSE_ENTRIES: MorseEntry[] = [
  { code: '.-', char: 'A', category: 'letter', example: 'Aid' },
  { code: '-...', char: 'B', category: 'letter', example: 'Blink' },
  { code: '-.-.', char: 'C', category: 'letter', example: 'Care' },
  { code: '-..', char: 'D', category: 'letter', example: 'Doctor' },
  { code: '.', char: 'E', category: 'letter', example: 'Eye' },
  { code: '..-.', char: 'F', category: 'letter', example: 'Focus' },
  { code: '--.', char: 'G', category: 'letter', example: 'Guide' },
  { code: '....', char: 'H', category: 'letter', example: 'Help' },
  { code: '..', char: 'I', category: 'letter', example: 'Input' },
  { code: '.---', char: 'J', category: 'letter', example: 'Join' },
  { code: '-.-', char: 'K', category: 'letter', example: 'Key' },
  { code: '.-..', char: 'L', category: 'letter', example: 'Light' },
  { code: '--', char: 'M', category: 'letter', example: 'Morse' },
  { code: '-.', char: 'N', category: 'letter', example: 'Nurse' },
  { code: '---', char: 'O', category: 'letter', example: 'Open' },
  { code: '.--.', char: 'P', category: 'letter', example: 'Pulse' },
  { code: '--.-', char: 'Q', category: 'letter', example: 'Quiet' },
  { code: '.-.', char: 'R', category: 'letter', example: 'Read' },
  { code: '...', char: 'S', category: 'letter', example: 'Speak' },
  { code: '-', char: 'T', category: 'letter', example: 'Text' },
  { code: '..-', char: 'U', category: 'letter', example: 'User' },
  { code: '...-', char: 'V', category: 'letter', example: 'Voice' },
  { code: '.--', char: 'W', category: 'letter', example: 'Water' },
  { code: '-..-', char: 'X', category: 'letter', example: 'X-ray' },
  { code: '-.--', char: 'Y', category: 'letter', example: 'Yes' },
  { code: '--..', char: 'Z', category: 'letter', example: 'Zero' },
  { code: '-----', char: '0', category: 'number', example: '0' },
  { code: '.----', char: '1', category: 'number', example: '1' },
  { code: '..---', char: '2', category: 'number', example: '2' },
  { code: '...--', char: '3', category: 'number', example: '3' },
  { code: '....-', char: '4', category: 'number', example: '4' },
  { code: '.....', char: '5', category: 'number', example: '5' },
  { code: '-....', char: '6', category: 'number', example: '6' },
  { code: '--...', char: '7', category: 'number', example: '7' },
  { code: '---..', char: '8', category: 'number', example: '8' },
  { code: '----.', char: '9', category: 'number', example: '9' },
  { code: '.-.-.-', char: '.', category: 'punctuation', example: 'Period' },
  { code: '--..--', char: ',', category: 'punctuation', example: 'Comma' },
  { code: '..--..', char: '?', category: 'punctuation', example: 'Question' },
  { code: '-.-.--', char: '!', category: 'punctuation', example: 'Alert' },
];

export const MORSE_TO_CHAR: Record<string, string> = Object.fromEntries(
  MORSE_ENTRIES.map((e) => [e.code, e.char])
);

export const CHAR_TO_MORSE: Record<string, string> = Object.fromEntries(
  MORSE_ENTRIES.map((e) => [e.char, e.code])
);

export function decodeMorseSequence(sequence: string): string | null {
  if (!sequence) return null;
  return MORSE_TO_CHAR[sequence] ?? null;
}

export function getMorseCandidates(prefix: string): MorseEntry[] {
  if (!prefix) return [];
  return MORSE_ENTRIES.filter((entry) => entry.code.startsWith(prefix)).slice(0, 6);
}

export function formatMorseSymbols(code: string): string {
  return code.replace(/\./g, '·').replace(/-/g, '—');
}

export interface AssistivePhrase {
  id: string;
  text: string;
  priority: 'urgent' | 'routine';
  morseHint: string;
}

export const ASSISTIVE_PHRASES: AssistivePhrase[] = [
  { id: 'help', text: 'HELP', priority: 'urgent', morseHint: '.... . .-.. .--.' },
  { id: 'pain', text: 'I AM IN PAIN', priority: 'urgent', morseHint: '.. / .- -- / .. -. / .--. .- .. -.' },
  { id: 'water', text: 'NEED WATER', priority: 'routine', morseHint: '-. . . -.. / .-- .- - . .-.' },
  { id: 'yes', text: 'YES', priority: 'routine', morseHint: '-.-- . ...' },
  { id: 'no', text: 'NO', priority: 'routine', morseHint: '-. ---' },
  { id: 'tired', text: 'I AM TIRED', priority: 'routine', morseHint: '.. / .- -- / - .. .-. . -..' },
  { id: 'thanks', text: 'THANK YOU', priority: 'routine', morseHint: '- .... .- -. -.- / -.-- --- ..-' },
  { id: 'call', text: 'CALL CAREGIVER', priority: 'urgent', morseHint: '-.-. .- .-.. .-..' },
];
