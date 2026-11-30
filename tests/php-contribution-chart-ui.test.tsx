import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {load} from 'cheerio';
import {expect,it} from 'vitest';
import {PhpContributionChart} from '../src/components/ports/php-contribution-chart';
import type {ContributionMonth} from '../src/lib/php/monthly';

function makeMonth(month:number,dwt:number):ContributionMonth{
 return {
  month,
  daysAvailable:30,
  daysExpected:30,
  dwt,
  calls:100,
  missingDwt:0,
  status:'complete',
  sites:[
   {id:'php-tan-vu',calls:100,dwt,missingDwt:0},
   {id:'php-hoang-dieu',calls:0,dwt:0,missingDwt:0},
   {id:'php-chua-ve',calls:0,dwt:0,missingDwt:0},
   {id:'php-htit',calls:0,dwt:0,missingDwt:0},
   {id:'dvp-dinh-vu',calls:0,dwt:0,missingDwt:0},
  ],
 };
}

it('formats DWT bar totals with two decimal places',()=>{
 const months=[makeMonth(1,4_661_234),makeMonth(2,4_600_000)];
 const vi=load(renderToStaticMarkup(createElement(PhpContributionChart,{locale:'vi',year:2026,months})));
 expect(vi('.php-chart-bar-total').eq(0).text()).toBe('4,66\u00a0Tr');
 expect(vi('.php-chart-bar-total').eq(1).text()).toBe('4,60\u00a0Tr');

 const en=load(renderToStaticMarkup(createElement(PhpContributionChart,{locale:'en',year:2026,months})));
 expect(en('.php-chart-bar-total').eq(0).text()).toBe('4.66M');
 expect(en('.php-chart-bar-total').eq(1).text()).toBe('4.60M');
});
