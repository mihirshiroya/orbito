import test from 'node:test'
import assert from 'node:assert/strict'
import {moveSkill,sections,clean} from '../../../Frontend/src/pages/preferences/model.ts'

test('native skill transitions use the shared web contract',()=>{
 const item={name:'Drawing',progress:35,resources:['Course']}
 let values={acquire:[item]}
 for(const [from,to] of [['acquire','courses'],['courses','skills'],['skills','acquire']]){
  values={...values,...clean(moveSkill(values,from,0,to))}
  assert.deepEqual(values[to],[item])
  assert.deepEqual(values[from],[])
 }
 assert.equal(sections.length,6)
})
