import { describe, expect, it } from 'vitest';
import { classifyHeading, findDeadline, findSalary, findWorkModel, parseDateLoose, parsePosting } from './parser';

const HTML = `
<div>
  <p>We are a research lab building safe AI. This is a hybrid role based in London.</p>
  <h2>About us</h2>
  <ul><li>We were founded in 2010</li></ul>
  <h3>The role</h3>
  <ul><li>Design and run large-scale experiments</li><li>Collaborate with research scientists</li></ul>
  <p><strong>Minimum qualifications:</strong></p>
  <ul><li>MSc or PhD in computer science</li><li>Strong Python skills</li></ul>
  <h3>Nice to have</h3>
  <ul><li>Experience with JAX</li></ul>
  <h3>Benefits</h3>
  <ul><li>Free lunch</li></ul>
  <p>Applications close on 14 January 2027. Salary: £90,000 - £120,000.</p>
</div>`;

describe('parsePosting (HTML)', () => {
  const parsed = parsePosting({ html: HTML });
  const kindOf = (text: string) => parsed.bullets.find((b) => b.text.includes(text))?.kind;

  it('classifies bullets from their section heading', () => {
    expect(kindOf('large-scale experiments')).toBe('responsibility');
    expect(kindOf('MSc or PhD')).toBe('must');
    expect(kindOf('Strong Python')).toBe('must');
    expect(kindOf('JAX')).toBe('nice');
    expect(kindOf('Free lunch')).toBe('ignore');
    expect(kindOf('founded in 2010')).toBe('ignore');
  });
  it('treats a bold paragraph as a heading', () => {
    expect(parsed.bullets.find((b) => b.text.includes('MSc'))?.section).toBe('Minimum qualifications');
  });
  it('finds deadline, work model and salary', () => {
    expect(parsed.deadline).toBe('2027-01-14');
    expect(parsed.workModel).toBe('Hybrid');
    expect(parsed.salary).toBe('£90,000 - £120,000');
  });
});

describe('parsePosting (plain text)', () => {
  const parsed = parsePosting({
    text: `Senior Engineer

What you'll do
- Build data pipelines
- Mentor engineers

Requirements:
• 5+ years of experience
• Fluent English

Preferred
* Kubernetes

Apply by March 3, 2027`,
  });
  it('splits bullets and classifies them', () => {
    expect(parsed.bullets.map((b) => [b.text, b.kind])).toEqual([
      ['Build data pipelines', 'responsibility'],
      ['Mentor engineers', 'responsibility'],
      ['5+ years of experience', 'must'],
      ['Fluent English', 'must'],
      ['Kubernetes', 'nice'],
    ]);
    expect(parsed.deadline).toBe('2027-03-03');
  });
  it('marks bullets under an unknown heading as ignored, for the user to review', () => {
    const p = parsePosting({ text: 'Stuff\n- one thing\n- another thing' });
    expect(p.bullets.every((b) => b.kind === 'ignore')).toBe(true);
    expect(p.bullets).toHaveLength(2);
  });
});

describe('helpers', () => {
  it('classifies headings', () => {
    expect(classifyHeading('What you’ll bring')).toBe('must');
    expect(classifyHeading('Bonus points')).toBe('nice');
    expect(classifyHeading('Key responsibilities')).toBe('responsibility');
    expect(classifyHeading('Perks & benefits')).toBe('ignore');
    expect(classifyHeading('Random')).toBeUndefined();
  });
  it('parses dates in several formats', () => {
    expect(parseDateLoose('by 2027-02-09')).toBe('2027-02-09');
    expect(parseDateLoose('1st of October 2026')).toBe('2026-10-01');
    expect(parseDateLoose('Sept 5, 2026')).toBe('2026-09-05');
    expect(parseDateLoose('Dec. 31, 2026')).toBe('2026-12-31');
    expect(parseDateLoose('soon')).toBeUndefined();
  });
  it('only reads a deadline next to a deadline phrase', () => {
    expect(findDeadline('Founded on 3 May 2020. Great team.')).toBeUndefined();
    expect(findDeadline('Closing date: 3 May 2027')).toBe('2027-05-03');
  });
  it('finds work model and salary', () => {
    expect(findWorkModel('This is a fully remote position')).toBe('Remote');
    expect(findWorkModel('Join us')).toBeUndefined();
    expect(findSalary('pay is $120k–$150k per year')).toBe('$120k–$150k');
    expect(findSalary('founded in 2010 with 300 people')).toBeUndefined();
  });
});
