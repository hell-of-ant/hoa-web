import Capacitor
import EventKit
import EventKitUI
import UIKit

/// 앱 안에서만 쓰는 플러그인(HoaCalendar)을 등록하는 첫 화면
class HoaViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(HoaCalendarPlugin())
    }
}

/// 행사를 아이폰 달력에 넣기. 시스템 편집 창을 채워서 띄우고 저장은 손님이 누른다.
/// iOS 17 부터 이 창은 앱 밖에서 돌아 달력 권한이 필요 없다. 그 전 iOS 는 권한이 있어야 해서 쓰지 않고
/// UNAVAILABLE 로 돌려준다(화면이 .ics 공유로 대신한다). 값은 events/app.js 의 calEvent 가 만든다.
@objc(HoaCalendarPlugin)
public class HoaCalendarPlugin: CAPPlugin, CAPBridgedPlugin, EKEventEditViewDelegate {
    public let identifier = "HoaCalendarPlugin"
    public let jsName = "HoaCalendar"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "add", returnType: CAPPluginReturnPromise)
    ]
    private lazy var store = EKEventStore()   // iOS 16 이하에서는 만들지도 않는다
    private var pending: CAPPluginCall?

    @objc func add(_ call: CAPPluginCall) {
        guard #available(iOS 17.0, *) else {
            call.reject("Calendar editor needs iOS 17", "UNAVAILABLE")
            return
        }
        let allDay = call.getBool("allDay") ?? false
        let dates = allDay
            ? (localDay(call.getString("startDate")), localDay(call.getString("lastDate")))
            : (instant(call.getDouble("start")), instant(call.getDouble("end")))
        guard let start = dates.0, let end = dates.1 else {
            call.reject("start and end are required")
            return
        }
        DispatchQueue.main.async {
            guard self.pending == nil, let host = self.bridge?.viewController, host.presentedViewController == nil else {
                call.reject("Another screen is open")
                return
            }
            let event = EKEvent(eventStore: self.store)
            event.title = call.getString("title")
            event.location = call.getString("location")
            event.notes = call.getString("notes")
            event.url = call.getString("url").flatMap { URL(string: $0) }
            if !allDay { event.timeZone = call.getString("timeZone").flatMap { TimeZone(identifier: $0) } }
            event.isAllDay = allDay
            event.startDate = start
            event.endDate = end

            let editor = EKEventEditViewController()
            editor.eventStore = self.store
            editor.event = event
            editor.editViewDelegate = self
            // 아래로 쓸어 닫으면 끝났다는 알림이 오지 않을 수 있어 취소·추가 단추로만 닫게 한다
            editor.isModalInPresentation = true
            self.pending = call
            host.present(editor, animated: true)
        }
    }

    public func eventEditViewController(_ controller: EKEventEditViewController, didCompleteWith action: EKEventEditViewAction) {
        controller.dismiss(animated: true)
        pending?.resolve(["saved": action == .saved])
        pending = nil
    }

    private func instant(_ ms: Double?) -> Date? {
        ms.map { Date(timeIntervalSince1970: $0 / 1000) }
    }

    /// 하루 종일 행사는 시각이 아니라 날짜다. 휴대폰 시간대의 그날 0시로 넣는다
    private func localDay(_ text: String?) -> Date? {
        let parts = (text ?? "").split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return Calendar(identifier: .gregorian).date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }
}
