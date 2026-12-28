import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {getSubjectProportionItems} from '../../../apps/web/components/action-center-today-support';
import {SubjectProportionBar} from '../../../packages/ui/src/micro-charts';
const require=createRequire(new URL('../../../apps/web/package.json',import.meta.url));
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
test('今日占比组件必须显示真实自定义科目名称',()=>{
 const today={subjectTimers:{subjects:[{id:'synthetic-science',title:'科学推理',todayEffectiveMinutes:2}]}};
 const items=getSubjectProportionItems(today as Parameters<typeof getSubjectProportionItems>[0]);
 const html=renderToStaticMarkup(React.createElement(SubjectProportionBar,{items,totalMinutes:2,showLegend:true}));
 assert.match(html,/科学推理/,'真实调用方传入的科目名称应贯通图例和悬浮提示');
});
