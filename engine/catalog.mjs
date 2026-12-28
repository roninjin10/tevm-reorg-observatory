export const art = {
  1:{title:'Solar Drift',artist:'Mira Vale',price:'2600'},
  2:{title:'Tidal Echo',artist:'Kai Mori',price:'1850'},
  3:{title:'Violet Hour',artist:'Ada Lin',price:'3200'},
  4:{title:'Alpine Haze',artist:'Eli North',price:'1400'},
  5:{title:'Ember Field',artist:'Nora Reed',price:'2150'},
  6:{title:'Blue Passage',artist:'Theo Park',price:'3800'}
}
export const curator='0x1000000000000000000000000000000000000001'
export const buyer='0x2000000000000000000000000000000000000002'
export const other='0x3000000000000000000000000000000000000003'
export const nobody='0x0000000000000000000000000000000000000000'
export function name(address) {
  return ({[curator]:'Gallery',[buyer]:'Alex Chen',[other]:'Sam Cole',[nobody]:'No buyer'})[address] ?? address
}
export const defaults={depth:3,price:'2400',replacement:'2200',target:1}
export function inputs(raw) {
  if (!raw || ![3,6,12].includes(raw.depth) || ![1,2,3].includes(raw.target)) throw Error('Choose a sample depth and a painting.')
  for(const value of [raw.price,raw.replacement]) {
    if(typeof value!=='string'|| !/^[1-9][0-9]{0,23}$/.test(value)) throw Error('Enter a positive whole number of up to 24 digits for each price.')
  }
  return {depth:raw.depth,price:raw.price,replacement:raw.replacement,target:raw.target}
}
