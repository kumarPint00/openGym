"""Static Android widget resource/receiver check (no SDK required).
This does not substitute for compiling and testing on an Android launcher."""
from pathlib import Path
import xml.etree.ElementTree as ET
import re

ROOT=Path(__file__).resolve().parents[2]/'frontend/android/app/src/main'
NS='{http://schemas.android.com/apk/res/android}'
res=ROOT/'res'
manifest=ET.parse(ROOT/'AndroidManifest.xml').getroot()
provider=(ROOT/'java/ch/duartesantos/opengym/VitalProgressWidgetProvider.java').read_text()
bridge=(ROOT/'java/ch/duartesantos/opengym/WidgetBridgePlugin.java').read_text()
expected={
 'Streak':('streak',2,1,'streak'),
 'MonthCalendar':('calendar',2,2,'calendar'),
 'StreakCalendar':('streak_calendar',3,2,'calendar'),
 'Weekly':('weekly',4,2,'weekly'),
 'Monthly':('monthly',4,2,'monthly'),
}
def ids(layout):
    return {v.split('/')[-1] for el in ET.parse(res/'layout'/f'{layout}.xml').iter()
            if (v:=el.get(NS+'id'))}
common={'vital_widget_root','vital_widget_content','vital_widget_message','vital_widget_title'}
metrics={f'vital_metric_{k}_{i}' for k in ('value','label','delta') for i in range(3)}|{'vital_widget_comparison'}
need={'streak':{'vital_widget_streak'},'calendar':{'vital_widget_calendar','vital_widget_streak'},
      'weekly':metrics|{'vital_widget_start'},'monthly':metrics|{'vital_widget_calendar'}}
for name,(kind,w,h,layout) in expected.items():
    receiver=next(r for r in manifest.findall('application/receiver')
                  if r.get(NS+'name')==f'.VitalProgressWidgetProvider${name}')
    assert ('@xml/vital_widget_'+kind+'_info')==receiver.find('meta-data').get(NS+'resource')
    info=ET.parse(res/'xml'/f'vital_widget_{kind}_info.xml').getroot()
    assert info.get(NS+'targetCellWidth')==str(w) and info.get(NS+'targetCellHeight')==str(h)
    assert info.get(NS+'initialLayout')=='@layout/widget_vital_'+layout
    preview=info.get(NS+'previewLayout').split('/')[-1]
    assert (res/'layout'/f'{preview}.xml').exists()
    assert (res/'drawable-nodpi'/f'vital_widget_preview_{kind}.png').exists()
    assert common|need[layout] <= ids('widget_vital_'+layout)
    assert f'class {name} extends VitalProgressWidgetProvider' in provider
    assert f'{name}.class' in provider
    print('PASS',name,f'{w}x{h}')
assert 'VitalProgressWidgetProvider.updateAll(getContext())' in bridge
assert 'opengym://start?pick=1' in provider
for p in [*res.glob('layout/widget_vital_*.xml'),*res.glob('layout/vital_preview_*.xml'),
          *res.glob('xml/vital_widget_*.xml'),res/'values/vital_widgets.xml']:
    ET.parse(p)
widget_ids=set.union(*(ids(x) for x in ('widget_vital_streak','widget_vital_calendar','widget_vital_weekly','widget_vital_monthly')))
assert set(re.findall(r'R\.id\.(\w+)',provider))<=widget_ids
print('PASS all native layout IDs and receiver resources; no SDK compilation performed')
