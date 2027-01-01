import { describe, expect, test } from 'vitest'
import { experienceList } from '@/app/resume/data'
import {
  buildCity,
  heightFor,
  parseMonth,
  SPACING,
  tenure,
} from '@/app/resume/matrix/cityModel'
import { complete, runCommand } from '@/app/resume/matrix/commands'

// A fixed "now" keeps Present roles stable.
const now = new Date(2027, 0, 1)
const city = buildCity(experienceList, now)
const byId = (id: string) => city.find((building) => building.id === id)!

describe('city model', () => {
  test('parses Resume dates, with Present as the current month', () => {
    expect(parseMonth('March 2025', now)).toBe(2025 * 12 + 2)
    expect(parseMonth('Present', now)).toBe(2027 * 12)
    expect(() => parseMonth('Spring 2025', now)).toThrow(/Unrecognised/)
  })

  test('every record is one building, with unique ids and handles', () => {
    expect(city).toHaveLength(experienceList.length)
    expect(new Set(city.map(({ id }) => id)).size).toBe(city.length)
    expect(new Set(city.map(({ handle }) => handle)).size).toBe(city.length)
    expect(byId('zalando').handle).toBe('zalando')
    expect(
      city
        .filter(({ handle }) => handle.startsWith('ulpgc'))
        .map(({ handle }) => handle),
    ).toEqual(['ulpgc-2009', 'ulpgc-2003'])
  })

  test('employers and schools sit in two districts', () => {
    const schools = city.filter(({ district }) => district === 'education')
    expect(schools.map(({ company }) => company)).toEqual(
      experienceList
        .filter(({ education }) => education)
        .map(({ company }) => company),
    )
    expect(city.filter(({ district }) => district === 'work')).toHaveLength(
      experienceList.length - schools.length,
    )
  })

  test('height follows tenure, clamped, with mentoring as a lower annex', () => {
    expect(byId('zalando').months).toBe(25)
    expect(tenure(25)).toBe('2 years 1 month')
    const towers = city
      .filter(({ annex }) => !annex)
      .sort((a, b) => a.months - b.months)
    towers
      .slice(1)
      .forEach((building, index) =>
        expect(building.height).toBeGreaterThanOrEqual(towers[index].height),
      )
    city.forEach(({ height }) => expect(height).toBeLessThanOrEqual(14))
    towers.forEach(({ height }) => expect(height).toBeGreaterThanOrEqual(3))
    const mentoring = byId('the-mentoring-club-adplist-org')
    expect(mentoring.annex).toBe(true)
    expect(mentoring.height).toBeLessThan(heightFor(mentoring.months))
  })

  test('buildings sit on an even grid, one empty row before education', () => {
    expect(new Set(city.map(({ x, z }) => `${x},${z}`)).size).toBe(city.length)
    const lastWorkRow = Math.min(
      ...city.filter(({ district }) => district === 'work').map(({ z }) => z),
    )
    const firstSchoolRow = Math.max(
      ...city
        .filter(({ district }) => district === 'education')
        .map(({ z }) => z),
    )
    expect(lastWorkRow - firstSchoolRow).toBe(2 * SPACING)
  })

  test('positions are plain text', () => {
    city.forEach(({ position }) => expect(position).not.toMatch(/[<>]/))
  })
})

describe('terminal commands', () => {
  test('a company name, prefix or cd shows the role and flies there', () => {
    for (const input of ['zalando', 'Zal', 'cd zalando']) {
      const result = runCommand(input, city)
      expect(result.kind).toBe('show')
      expect(result.focus).toEqual(['zalando'])
      expect(result.lines).toContain('Frontend Developer')
      expect(result.lines[0]).toBe('ACCESS GRANTED: ZALANDO')
    }
    expect(runCommand('superbet', city).focus).toEqual([
      'super-formerly-happening-superbet',
    ])
  })

  test('a year lists every role active then, most recent first', () => {
    const result = runCommand('2016', city)
    expect(result.kind).toBe('year')
    expect(result.focus).toEqual(['zalando', 'ocado', 'dream-maker-factory'])
    expect(result.lines[0]).toBe('3 records active in 2016:')
  })

  test('a shared name shows every match, most recent first', () => {
    expect(runCommand('ulpgc', city).focus).toEqual([
      'university-of-las-palmas-de-gran-canaria-2009',
      'university-of-las-palmas-de-gran-canaria-2003',
    ])
  })

  test('unknown input and empty years point back to help', () => {
    expect(runCommand('gibberish', city)).toMatchObject({
      kind: 'unknown',
      focus: [],
    })
    expect(runCommand('gibberish', city).lines[0]).toMatch(
      /ACCESS DENIED.*help/,
    )
    expect(runCommand('1999', city).lines[0]).toBe(
      'No records for 1999. Try a year from 2003 to 2027.',
    )
    expect(runCommand('   ', city).kind).toBe('empty')
  })

  test('listing, help, clear and exit', () => {
    expect(runCommand('ls', city).focus).toHaveLength(city.length)
    expect(runCommand('education', city).focus).toHaveLength(3)
    expect(runCommand('help', city).kind).toBe('help')
    expect(runCommand('clear', city).kind).toBe('clear')
    expect(runCommand('exit', city).kind).toBe('exit')
  })

  test('tab completion offers commands first, then handles', () => {
    expect(complete('za', city)).toEqual(['zalando'])
    expect(complete('e', city)).toEqual(['education', 'exit'])
    expect(complete('cd ul', city)).toEqual(['ulpgc-2009', 'ulpgc-2003'])
    expect(complete('', city)).toEqual([])
  })

  test('no output uses an em dash', () => {
    const inputs = [
      'help',
      'ls',
      'education',
      'whoami',
      '2016',
      '1999',
      'nothing',
      ...city.map(({ handle }) => handle),
    ]
    inputs
      .flatMap((input) => runCommand(input, city).lines)
      .forEach((line) =>
        expect(line).not.toContain(String.fromCodePoint(0x2014)),
      )
  })
})
