import test from 'node:test';
import assert from 'node:assert/strict';
import {WORDS,validateClue,finalClues,revealed} from './game.js';
test('all 22 supplied Christmas answers are included',()=>{assert.equal(WORDS.length,22);assert.ok(WORDS.includes('12 Days of Christmas'));});
test('one word validation rejects sentences, digits, symbols, title words',()=>{
 for(const clue of ['two words','12','A+','Home','christmas'])assert.ok(validateClue(clue,'Driving Home for Christmas'));
 assert.equal(validateClue('Motorway','Driving Home for Christmas'),'');
});
test('all copies of duplicates disappear, case-insensitively, within a team only',()=>{
 const r={assignments:{a:{teamId:'red'},b:{teamId:'red'},c:{teamId:'red'},d:{teamId:'blue'},e:{teamId:'red',guesser:true}},clues:{a:{word:'Kevin'},b:{word:'KEVIN'},c:{word:'Burglar'},d:{word:'Burglar'},e:{word:'Secret'}}};
 assert.deepEqual(finalClues(r,'red'),['Burglar']);assert.deepEqual(finalClues(r,'blue'),['Burglar']);
 r.excluded={c:true};assert.deepEqual(finalClues(r,'red'),[]);
});
test('timer reveals at the deadline and host can reveal early',()=>{
 assert.equal(revealed({phase:'submission',endsAt:1000},999),false);
 assert.equal(revealed({phase:'submission',endsAt:1000},1000),true);
 assert.equal(revealed({phase:'reveal',endsAt:1000},1),true);
});
