import { problem, solve } from './solver.js';
onmessage = ({ data: { n, marks } }) => { try { postMessage({ n, out: solve(problem(marks)) }); } catch (e) { postMessage({ n, error: e.message }); } };
