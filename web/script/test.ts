import {strict as assert} from 'node:assert'
import {topics} from '../shared/schema'
import {clarify,follow,transcribe} from '../server/intelligence'
async function test(){
 assert.equal(topics.length,5)
 for(const group of topics)assert.equal(group.length,5)
 assert.match(await clarify('What does EOR mean?',2,0),/employer of record/i)
 assert.match(await clarify('what is a rate card?',1,1),/agreed prices/i)
 assert.match(await follow('We want to change the route for finance',1,0,[]),/milestone/)
 assert.match(await follow('There are 500',0,0,[]),/located/)
 assert.match(await follow('Three contractors',1,0,[]),/team and location/)
 assert.match(await follow('USD 50000',3,1,[]),/exact amount/)
 assert.equal(await transcribe(new Float32Array(16000)),'')
 console.log('Discovery checks passed')
}
test().catch(err=>{console.error(err);process.exitCode=1})
