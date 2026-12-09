export const WORDS = [
 'Home Alone','Die Hard','The Snowman','Polar Express','Love Actually',
 'The Nightmare Before Christmas','How the Grinch Stole Christmas','Gremlins',
 'Roast Turkey','Mulled Wine','Stollen','Panettone','Christmas Pudding','Mince Pies',
 'All I Want for Christmas Is You','12 Days of Christmas','O Little Town of Bethlehem',
 'Rockin Around the Christmas Tree','Fairytale of New York','Silent Night',
 'Driving Home for Christmas','Last Christmas'
];
export function normalize(word){return word.normalize('NFKC').toLocaleLowerCase('en').trim().replace(/[’‘]/g,"'");}
export function validateClue(clue,target){
 const text=clue.trim();
 if(!text || text.length>40 || !/^\p{L}+(?:['’]\p{L}+)*$/u.test(text)) return 'Enter one word using letters only (an apostrophe is okay).';
 if(normalize(target).split(/[^\p{L}]+/u).includes(normalize(text))) return 'Your clue cannot be a word in the answer.';
 return '';
}
export function finalClues(round,teamId){
 const entries=Object.entries(round?.clues||{}).filter(([id])=>round.assignments?.[id]?.teamId===teamId && !round.assignments[id].guesser);
 const counts={};
 for(const [,entry] of entries) counts[normalize(entry.word)]=(counts[normalize(entry.word)]||0)+1;
 return entries.filter(([id,entry])=>counts[normalize(entry.word)]===1&&!round.excluded?.[id]).map(([,entry])=>entry.word).sort((a,b)=>a.localeCompare(b));
}
export function revealed(round){return round?.phase==='reveal';}
export function submissionsClosed(round,now=Date.now()){return !!round&&(round.phase!=='submission'||now>=round.endsAt);}

export function categoryFor(word){
 const index=WORDS.findIndex(answer=>normalize(answer)===normalize(word));
 return index<0?'Custom word':index<8?'Christmas Movies':index<14?'Christmas Food':'Christmas Songs';
}
