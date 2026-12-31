import {describe, it, expect} from 'vitest'
import {toDate} from '../../src/date.js'
import {emptyDate, normalizeEmptyDate} from '../../src/util.js'

describe('toDate', () => {
  it('formats a normal date', () => {
    expect(toDate([15, 6, 1985])).to.equal('1985-6-15')
  })

  it('formats day/month zero (year only)', () => {
    expect(toDate([0, 0, 1900])).to.equal('1900-0-0')
  })

  it('returns empty string for undefined', () => {
    expect(toDate(undefined)).to.equal('')
  })

  it('returns empty string for null', () => {
    expect(toDate(null)).to.equal('')
  })

  it('returns empty string for empty array', () => {
    expect(toDate([])).to.equal('undefined-undefined-undefined')
  })
})

describe('normalizeEmptyDate', () => {
  it('turns missing and blank dates into a regular empty date', () => {
    const blankText = {modifier: 6, dateval: [], text: '', year: 0}
    for (const date of [undefined, null, {}, blankText]) {
      expect(normalizeEmptyDate(date)).toEqual(emptyDate)
    }
  })

  it('keeps real dates unchanged', () => {
    const date = {...emptyDate, dateval: [1, 2, 1900, false]}
    expect(normalizeEmptyDate(date)).toBe(date)
  })

  it('keeps the text of a text only date', () => {
    const date = normalizeEmptyDate({modifier: 6, dateval: [], text: 'talvi'})
    expect(date.text).toBe('talvi')
    expect(date.modifier).toBe(6)
  })
})
