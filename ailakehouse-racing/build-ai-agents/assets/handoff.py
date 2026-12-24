"""Write nonsecret session outputs to a local per-learner checkpoint."""
import argparse
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

FIELDS = {'F1': ('foundation', {'schema','view'}), 'F2': ('foundation', {'external_catalog','flow_ref','endpoint'}),
          'A1': ('advanced', {'policy_file','tool_route'}), 'A2': ('advanced', {'review_url','review_id'})}
PREVIOUS = {'F2':'F1', 'A2':'A1'}

def save(path, learner, step, values):
    section, required = FIELDS[step]
    if set(values) != required or any(not str(v).strip() for v in values.values()):
        raise ValueError('Supply exactly these populated fields: ' + ', '.join(sorted(required)))
    path.parent.mkdir(parents=True, exist_ok=True)
    state = json.loads(path.read_text()) if path.exists() else {'version':'2026-12-09.1','case_id':'ASTERION-R1','learner_id':learner,'completed':[]}
    if state['version'] != '2026-12-09.1' or state['learner_id'] != learner:
        raise ValueError('Wrong learner or contract version')
    if step in PREVIOUS and PREVIOUS[step] not in state['completed']:
        raise ValueError('Load the preceding checkpoint first')
    state.setdefault(section, {}).update(values)
    if step not in state['completed']:
        state['completed'].append(step)
    with NamedTemporaryFile('w', dir=path.parent, delete=False) as stream:
        json.dump(state,stream,indent=2)
        stream.write('\n')
    os.replace(stream.name,path)
    return state

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('path',type=Path)
    p.add_argument('learner')
    p.add_argument('step',choices=FIELDS)
    p.add_argument('fields',nargs='+',metavar='key=value')
    a=p.parse_args()
    try:
        save(a.path,a.learner,a.step,dict(x.split('=',1) for x in a.fields))
    except (ValueError,OSError) as err:
        p.error(str(err))
    print('Saved',a.step,'to',a.path)
