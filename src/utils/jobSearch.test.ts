import { describe, expect, it } from 'vitest';
import { matchesJobSearch } from './jobSearch';

describe('matchesJobSearch', () => {
  it('matches company aliases while preserving Chinese display fields', () => {
    const jdJob = { company: '京东', jobTitle: '数据分析师', location: '北京' };
    const alibabaJob = { company: '阿里巴巴', jobTitle: '商业分析师', location: '杭州' };

    expect(matchesJobSearch(jdJob, 'jd')).toBe(true);
    expect(matchesJobSearch(jdJob, 'jd.com')).toBe(true);
    expect(matchesJobSearch(alibabaJob, 'alibaba')).toBe(true);
    expect(jdJob.company).toBe('京东');
    expect(alibabaJob.company).toBe('阿里巴巴');
  });
});
