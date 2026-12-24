package com.hellofant.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.CalendarContract;
import android.provider.CalendarContract.Events;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 행사를 휴대폰 달력에 넣기. 달력 앱의 추가 화면을 채워서 열기만 하고 저장은 손님이 누른다.
 * 달력을 읽거나 직접 쓰지 않아 권한이 필요 없다. 값은 화면(events/app.js 의 calEvent)이 만든다.
 */
@CapacitorPlugin(name = "HoaCalendar")
public class HoaCalendarPlugin extends Plugin {

    @PluginMethod
    public void add(PluginCall call) {
        Long start = call.getLong("start");
        Long end = call.getLong("end");
        if (start == null || end == null) {
            call.reject("start and end are required");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_INSERT)
            .setData(Events.CONTENT_URI)
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start.longValue())
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end.longValue())
            .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, Boolean.TRUE.equals(call.getBoolean("allDay", false)))
            .putExtra(Events.TITLE, call.getString("title", ""))
            .putExtra(Events.EVENT_LOCATION, call.getString("location", ""))
            .putExtra(Events.DESCRIPTION, call.getString("notes", ""));
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("No calendar app", "NO_CALENDAR");
        }
    }
}
