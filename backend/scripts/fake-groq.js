// Dev/CI helper: run a fake Groq API so the app can be exercised without a real key.
import { startFakeGroq } from '../tests/fakeGroq.js';
const port = Number(process.env.FAKE_GROQ_PORT || 4010);
const { url } = await startFakeGroq(port);
console.log(`Fake Groq listening at ${url}`);
