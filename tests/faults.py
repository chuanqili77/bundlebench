"""Local failure injection. No network calls."""
import json
from types import SimpleNamespace as NS
from pathlib import Path

live=json.loads(Path('evidence/live.json').read_text())
opening, attempt=live['calls'][:2]
def same(call):
    a,b=call(),call()
    if a!=b:
        raise ValueError('Disagreement')
    return a

gl=NS(Contract=object,public=NS(write=lambda f:f,view=lambda f:f),vm=NS(UserError=ValueError),
      message=NS(sender_address=opening['from']),eq_principle=NS(strict_eq=same),nondet=NS(web=NS()))
scope=dict(gl=gl,u256=int,TreeMap=dict)
exec(Path('contract.py').read_text().replace('from genlayer import *',''),scope)
cls=next(v for v in scope.values() if isinstance(v,type) and hasattr(v,'open_case'))
c=cls()
c.records={}
_,partner,spec=opening['args']
c.open_case(1,partner,spec)
gl.message.sender_address=partner
before=c.read(1)
def outage(*args):
    raise TimeoutError()
gl.nondet.web.get=gl.nondet.exec_prompt=outage
def reject(revision,text,err):
    try:
        getattr(c,attempt['fn'])(1,revision,text)
    except err:
        assert before==c.read(1)
        return
    raise AssertionError("Unexpected acceptance")
entry='10:red bicycle|12:blue canoe'
reject(0,'',ValueError)
reject(1,entry,ValueError)
reject(0,entry,TimeoutError)

def dispute(call):
    raise ValueError("Simulated consensus failure")
gl.eq_principle.strict_eq=dispute
reject(0,entry,ValueError)
gl.eq_principle.strict_eq=same

gl.nondet.exec_prompt=lambda p:'[[3],[2]]'
reject(0,entry,ValueError)
gl.nondet.exec_prompt=lambda p:'[[0],[2]]'
c.clear(1,0,'10:either item|12:blue canoe')
assert json.loads(c.read(1))['events'][-1]['result']=='CLARIFY'
for i,(v,winners) in enumerate([(20,[1,2]),(22,[1,2]),(25,[3])],2):
    gl.message.sender_address=opening['from']
    c.open_case(i,partner,spec)
    gl.message.sender_address=partner
    outputs=iter(['[[1],[2],[2,1]]','[[1],[2],[1,2]]'])
    gl.nondet.exec_prompt=lambda p:next(outputs)
    c.clear(i,0,f'10:red bike|12:blue canoe|{v}:both')
    assert json.loads(c.read(i))['award']==winners

print("Offline transition checks passed")
