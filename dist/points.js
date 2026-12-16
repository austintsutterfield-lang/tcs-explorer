// Local section-space anchors, after the component's modeling transforms.
// The diaphragm is pinned at its fixed rim, the lever at its pivot.
import {bypassPoints} from './bypass.js'
import {drainPoints} from './drain.js'
import {platePoints} from './coldplate.js'
import {filterPoints} from './filter.js'
import {plcPoints} from './plc.js'
import {vfdPoints} from './vfd.js'
export const innerPoints={
 filter:filterPoints,plc:plcPoints,vfd:vfdPoints,
 plate:platePoints,
 bypass:bypassPoints,drain:drainPoints,
 buffer:{
  inlet:[1.22,-.12,.33], baffle:[.46,.076,.24], bulk:[-.19,-.41,.045],
  outlet:[-.12,1.51,.057], shell:[-.751,.66,.24], drain:[0,-1.479,.15]
 },
 exp:{
  branch:[-.105,-1.44,.05], water:[.145,-.687,.035], rubber:[.674,0,.097],
  gas:[-.065,.70,.042], shell:[-.734,.325,.32]
 },
 air:{
  inlet:[1.13,.194,.27], media:[.058,-.567,.177], vent:[0,1.34,.14],
  outlet:[-1.13,.194,.27], body:[-.573,-.812,.20], drain:[0,-1.246,.18]
 },
 vent:{
  inlet:[-.113,-1.28,.056], float:[-.157,-.187,.449], link:[.495,.631,.226],
  seat:[.131,1.13,.146], body:[-.639,.439,.27]
 },
 ev:{
  meter:[-.919,-1.078,.025], drive:[.667,.183,.15], ball:[-.856,.286,.04],
  probe:[-.90,.986,.018], return:[-.402,-1.478,.129]
 },
 pump:{
  eye:[-.193,-1.322,1.62], drive:[0,.08,.112], impeller:[.047,.662,.11],
  scroll:[-.821,.696,.211], outlet:[1.368,1.489,.163]
 },
 hx:{
  primary:[-.3185,.53,.496], secondary:[.7405,-.492,.496],
  plates:[-.495,-.417,.54], seals:[.608,.831,.464], frame:[-1.042,0,.426], heat:[.211,.193,.584]
 }
}
