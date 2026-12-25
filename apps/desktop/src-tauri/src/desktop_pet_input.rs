use serde::Deserialize;

#[cfg(target_os = "windows")]
pub(super) mod windows {
    use std::{ffi::c_void, io};

    const GWL_STYLE: i32 = -16;
    const GWL_EXSTYLE: i32 = -20;
    const WS_CAPTION: i32 = 0x00C0_0000;
    pub(super) const TOPMOST: i32 = 0x0000_0008;
    pub(super) const TRANSPARENT: i32 = 0x0000_0020;
    pub(super) const LAYERED: i32 = 0x0008_0000;
    const GW_HWNDPREV: u32 = 3;
    const DWMWA_CLOAKED: u32 = 14;
    const MONITOR_DEFAULTTONEAREST: u32 = 2;

    #[repr(C)]
    #[derive(Clone, Copy, Debug, PartialEq, Eq)]
    pub(super) struct WinRect {
        pub(super) left: i32,
        pub(super) top: i32,
        pub(super) right: i32,
        pub(super) bottom: i32,
    }

    #[repr(C)]
    struct MonitorInfo {
        cb_size: u32,
        rc_monitor: WinRect,
        rc_work: WinRect,
        dw_flags: u32,
    }

    #[link(name = "user32")]
    extern "system" {
        fn GetWindowLongW(window: *mut c_void, index: i32) -> i32;
        fn SetWindowLongW(window: *mut c_void, index: i32, value: i32) -> i32;
        fn GetWindow(window: *mut c_void, command: u32) -> *mut c_void;
        fn IsWindowVisible(window: *mut c_void) -> i32;
        fn IsIconic(window: *mut c_void) -> i32;
        fn IsZoomed(window: *mut c_void) -> i32;
        fn GetWindowRect(window: *mut c_void, rect: *mut WinRect) -> i32;
        fn GetForegroundWindow() -> *mut c_void;
        fn GetShellWindow() -> *mut c_void;
        fn GetClassNameW(window: *mut c_void, class_name: *mut u16, max_count: i32) -> i32;
        fn MonitorFromWindow(window: *mut c_void, flags: u32) -> *mut c_void;
        fn GetMonitorInfoW(monitor: *mut c_void, info: *mut MonitorInfo) -> i32;
        fn SetWindowPos(
            window: *mut c_void,
            insert_after: *mut c_void,
            x: i32,
            y: i32,
            cx: i32,
            cy: i32,
            flags: u32,
        ) -> i32;
    }

    #[link(name = "dwmapi")]
    extern "system" {
        fn DwmGetWindowAttribute(window: *mut c_void, attribute: u32, value: *mut c_void, size: u32) -> i32;
    }

    #[link(name = "kernel32")]
    extern "system" {
        fn SetLastError(code: u32);
    }

    fn window_rect(window: *mut c_void) -> Option<WinRect> {
        let mut rect = WinRect { left: 0, top: 0, right: 0, bottom: 0 };
        (unsafe { GetWindowRect(window, &mut rect) } != 0).then_some(rect)
    }

    fn is_cloaked(window: *mut c_void) -> bool {
        let mut cloaked: i32 = 0;
        unsafe {
            DwmGetWindowAttribute(
                window,
                DWMWA_CLOAKED,
                (&mut cloaked as *mut i32).cast(),
                std::mem::size_of::<i32>() as u32,
            ) == 0
                && cloaked != 0
        }
    }

    pub(super) fn has_non_topmost_window_above(hwnd: *mut c_void) -> bool {
        let mut current = unsafe { GetWindow(hwnd, GW_HWNDPREV) };
        while !current.is_null() {
            if unsafe { IsWindowVisible(current) != 0 && IsIconic(current) == 0 } && !is_cloaked(current) {
                if let Some(rect) = window_rect(current) {
                    if rect.right > rect.left && rect.bottom > rect.top {
                        let ex_style = unsafe { GetWindowLongW(current, GWL_EXSTYLE) };
                        if (ex_style & TOPMOST) == 0 {
                            return true;
                        }
                    }
                }
            }
            current = unsafe { GetWindow(current, GW_HWNDPREV) };
        }
        false
    }

    pub(super) fn is_borderless_fullscreen_rect(
        style: i32,
        zoomed: bool,
        is_shell: bool,
        window_rect: WinRect,
        monitor_rect: WinRect,
    ) -> bool {
        !is_shell
            && !zoomed
            && (style & WS_CAPTION) == 0
            && window_rect.left <= monitor_rect.left
            && window_rect.top <= monitor_rect.top
            && window_rect.right >= monitor_rect.right
            && window_rect.bottom >= monitor_rect.bottom
    }

    fn is_shell_desktop_window(window: *mut c_void) -> bool {
        if window == unsafe { GetShellWindow() } {
            return true;
        }
        let mut buffer = [0u16; 32];
        let len = unsafe { GetClassNameW(window, buffer.as_mut_ptr(), buffer.len() as i32) };
        if len <= 0 {
            return false;
        }
        let name = String::from_utf16_lossy(&buffer[..len as usize]);
        matches!(name.as_str(), "Progman" | "WorkerW")
    }

    fn monitor_rect(window: *mut c_void) -> Option<WinRect> {
        let monitor = unsafe { MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST) };
        if monitor.is_null() {
            return None;
        }
        let mut info = MonitorInfo {
            cb_size: std::mem::size_of::<MonitorInfo>() as u32,
            rc_monitor: WinRect { left: 0, top: 0, right: 0, bottom: 0 },
            rc_work: WinRect { left: 0, top: 0, right: 0, bottom: 0 },
            dw_flags: 0,
        };
        (unsafe { GetMonitorInfoW(monitor, &mut info) } != 0).then_some(info.rc_monitor)
    }

    fn foreground_covers_monitor_fullscreen(hwnd: *mut c_void) -> bool {
        let fg = unsafe { GetForegroundWindow() };
        if fg.is_null() || fg == hwnd || unsafe { IsWindowVisible(fg) == 0 || IsIconic(fg) != 0 } {
            return false;
        }
        let pet_monitor = unsafe { MonitorFromWindow(hwnd, MONITOR_DEFAULTTONEAREST) };
        let fg_monitor = unsafe { MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST) };
        if pet_monitor.is_null() || pet_monitor != fg_monitor {
            return false;
        }
        let (Some(fg_rect), Some(mon_rect)) = (window_rect(fg), monitor_rect(hwnd)) else {
            return false;
        };
        let style = unsafe { GetWindowLongW(fg, GWL_STYLE) };
        let zoomed = unsafe { IsZoomed(fg) != 0 };
        is_borderless_fullscreen_rect(style, zoomed, is_shell_desktop_window(fg), fg_rect, mon_rect)
    }

    fn restore_topmost_hwnd(hwnd: *mut c_void) -> io::Result<()> {
        const SWP_NOSIZE: u32 = 0x0001;
        const SWP_NOMOVE: u32 = 0x0002;
        const SWP_NOACTIVATE: u32 = 0x0010;
        const FLAGS: u32 = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
        let notopmost = -2isize as *mut c_void;
        let topmost = -1isize as *mut c_void;
        // Cycle NOTOPMOST -> TOPMOST so Windows re-promotes a window whose WS_EX_TOPMOST
        // style bit stayed set after fullscreen or desktop Z-order demotion.
        if unsafe { SetWindowPos(hwnd, notopmost, 0, 0, 0, 0, FLAGS) } == 0
            || unsafe { SetWindowPos(hwnd, topmost, 0, 0, 0, 0, FLAGS) } == 0
        {
            return Err(io::Error::last_os_error());
        }
        Ok(())
    }

    pub(super) fn reconcile_topmost_hwnd(hwnd: *mut c_void, force: bool) -> io::Result<bool> {
        if !force {
            if unsafe { IsWindowVisible(hwnd) == 0 || IsIconic(hwnd) != 0 } {
                return Ok(false);
            }
            if !has_non_topmost_window_above(hwnd) || foreground_covers_monitor_fullscreen(hwnd) {
                return Ok(false);
            }
        }
        restore_topmost_hwnd(hwnd)?;
        Ok(true)
    }

    pub(in crate::desktop_pet) fn ensure_topmost(window: &tauri::WebviewWindow, force: bool) -> tauri::Result<bool> {
        Ok(reconcile_topmost_hwnd(window.hwnd()?.0, force)?)
    }

    pub(super) fn cursor_style(style: i32, ignore: bool, reminder: bool) -> i32 {
        if reminder {
            return style & !(LAYERED | TRANSPARENT);
        }
        let layered_style = style | LAYERED;
        if ignore { layered_style | TRANSPARENT } else { layered_style & !TRANSPARENT }
    }

    pub(in crate::desktop_pet) fn set_cursor_passthrough(window: &tauri::WebviewWindow, ignore: bool, reminder: bool) -> tauri::Result<()> {
        let hwnd = window.hwnd()?.0;
        unsafe { SetLastError(0) };
        let style = unsafe { GetWindowLongW(hwnd, GWL_EXSTYLE) };
        if style == 0 {
            let error = io::Error::last_os_error();
            if error.raw_os_error() != Some(0) { return Err(error.into()); }
        }
        let updated = cursor_style(style, ignore, reminder);
        if style != updated {
            // Keep composition on the same layered surface and avoid a frame redraw on hover.
            unsafe { SetLastError(0) };
            if unsafe { SetWindowLongW(hwnd, GWL_EXSTYLE, updated) } == 0 {
                let error = io::Error::last_os_error();
                if error.raw_os_error() != Some(0) { return Err(error.into()); }
            }
        }
        Ok(())
    }
}

#[derive(Clone, Deserialize)]
pub(crate) struct HitRect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    #[serde(default)]
    radius: f64,
}

impl HitRect {
    fn contains(&self, x: f64, y: f64) -> bool {
        if !(x >= self.x && y >= self.y && x < self.x + self.width && y < self.y + self.height) { return false; }
        let radius = self.radius.max(0.0).min(self.width / 2.0).min(self.height / 2.0);
        if radius == 0.0 { return true; }
        let edge_x = (x - self.x).min(self.x + self.width - x);
        let edge_y = (y - self.y).min(self.y + self.height - y);
        (radius - edge_x).max(0.0).hypot((radius - edge_y).max(0.0)) <= radius
    }
}

#[derive(Clone, Deserialize)]
pub(crate) struct SpriteHitMask {
    rect: HitRect,
    width: usize,
    height: usize,
    pixels: String,
}

impl SpriteHitMask {
    fn contains(&self, x: f64, y: f64) -> bool {
        if !self.rect.contains(x, y) { return false; }
        let column = ((x - self.rect.x) / self.rect.width * self.width as f64) as usize;
        let row = ((y - self.rect.y) / self.rect.height * self.height as f64) as usize;
        self.pixels.as_bytes().get(row * self.width + column) == Some(&b'1')
    }
}

#[derive(Clone, Deserialize)]
pub(crate) struct HitRegions {
    pub(super) held: bool,
    avatar: Option<HitRect>,
    sprite: Option<SpriteHitMask>,
    bubble: Option<HitRect>,
}

impl HitRegions {
    pub(super) fn valid(&self) -> bool {
        self.sprite.as_ref().map_or(true, |mask| {
            (1..=100).contains(&mask.width) && (1..=100).contains(&mask.height)
                && mask.pixels.len() == mask.width * mask.height
                && mask.pixels.bytes().all(|pixel| pixel == b'0' || pixel == b'1')
        })
    }

    pub(super) fn contains(&self, x: f64, y: f64) -> bool {
        let avatar = self.sprite.as_ref().map_or_else(
            || self.avatar.as_ref().is_some_and(|rect| rect.contains(x, y)),
            |sprite| sprite.contains(x, y),
        );
        self.held || avatar || self.bubble.as_ref().is_some_and(|bubble| bubble.contains(x, y))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_os = "windows")]
    #[test]
    fn cursor_crossing_the_sprite_keeps_the_window_layered() {
        use super::windows::{cursor_style, LAYERED, TRANSPARENT};
        let topmost = 0x0008;
        let outside = cursor_style(topmost, true, false);
        assert_eq!(outside, topmost | LAYERED | TRANSPARENT);
        let inside = cursor_style(outside, false, false);
        assert_eq!(outside ^ inside, TRANSPARENT);
        assert_eq!(cursor_style(inside, true, false), outside);
        assert_eq!(cursor_style(outside, false, true), topmost);
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn restores_topmost_when_demoted_below_a_normal_window() {
        use std::ffi::c_void;
        use super::windows::{
            has_non_topmost_window_above, is_borderless_fullscreen_rect, reconcile_topmost_hwnd,
            WinRect, LAYERED, TOPMOST, TRANSPARENT,
        };

        #[link(name = "user32")]
        extern "system" {
            fn CreateWindowExW(
                ex_style: u32, class_name: *const u16, window_name: *const u16, style: u32,
                x: i32, y: i32, width: i32, height: i32,
                parent: *mut c_void, menu: *mut c_void, instance: *mut c_void, param: *mut c_void,
            ) -> *mut c_void;
            fn DestroyWindow(window: *mut c_void) -> i32;
            fn ShowWindow(window: *mut c_void, command: i32) -> i32;
            fn SetWindowPos(
                window: *mut c_void, insert_after: *mut c_void,
                x: i32, y: i32, cx: i32, cy: i32, flags: u32,
            ) -> i32;
            fn GetWindow(window: *mut c_void, command: u32) -> *mut c_void;
        }

        struct TestWindow(*mut c_void);
        impl Drop for TestWindow {
            fn drop(&mut self) {
                if !self.0.is_null() {
                    unsafe { DestroyWindow(self.0) };
                }
            }
        }

        fn wide(text: &str) -> Vec<u16> {
            text.encode_utf16().chain(std::iter::once(0)).collect()
        }

        fn is_above(upper: *mut c_void, lower: *mut c_void) -> bool {
            let mut current = unsafe { GetWindow(lower, 3) };
            while !current.is_null() {
                if current == upper {
                    return true;
                }
                current = unsafe { GetWindow(current, 3) };
            }
            false
        }

        let class = wide("STATIC");
        let pet_name = wide("EmemoPetTopmostTest");
        let normal_name = wide("EmemoNormalWindowTest");
        const WS_POPUP: u32 = 0x8000_0000;
        const SW_SHOWNOACTIVATE: i32 = 4;
        const SWP_NOSIZE: u32 = 0x0001;
        const SWP_NOMOVE: u32 = 0x0002;
        const SWP_NOACTIVATE: u32 = 0x0010;

        let pet = TestWindow(unsafe {
            CreateWindowExW(
                (TOPMOST | LAYERED | TRANSPARENT) as u32,
                class.as_ptr(), pet_name.as_ptr(), WS_POPUP,
                -3000, -3000, 88, 88,
                std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut(),
            )
        });
        let normal = TestWindow(unsafe {
            CreateWindowExW(
                0,
                class.as_ptr(), normal_name.as_ptr(), WS_POPUP,
                -3000, -3000, 200, 200,
                std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut(),
            )
        });
        assert!(!pet.0.is_null() && !normal.0.is_null());

        unsafe {
            ShowWindow(pet.0, SW_SHOWNOACTIVATE);
            ShowWindow(normal.0, SW_SHOWNOACTIVATE);
        }
        assert!(!is_above(normal.0, pet.0));
        assert!(!reconcile_topmost_hwnd(pet.0, false).expect("steady topmost check"));

        // Demote the pet below a normal non-topmost window, reproducing Windows topmost band loss.
        assert_ne!(unsafe {
            SetWindowPos(pet.0, normal.0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
        }, 0);
        assert!(is_above(normal.0, pet.0));
        assert!(has_non_topmost_window_above(pet.0));

        // Automatic reconciliation (unless a borderless fullscreen window currently owns the monitor)
        // or explicit forced recovery must re-promote it back above normal windows.
        assert!(reconcile_topmost_hwnd(pet.0, false).unwrap() || reconcile_topmost_hwnd(pet.0, true).unwrap());
        assert!(!is_above(normal.0, pet.0));
        assert!(!has_non_topmost_window_above(pet.0));
        assert!(!reconcile_topmost_hwnd(pet.0, false).expect("no-op once restored"));

        let monitor = WinRect { left: 0, top: 0, right: 1920, bottom: 1080 };
        let full = WinRect { left: 0, top: 0, right: 1920, bottom: 1080 };
        let maximized_overhang = WinRect { left: -7, top: -7, right: 1927, bottom: 1087 };
        assert!(is_borderless_fullscreen_rect(WS_POPUP as i32, false, false, full, monitor));
        assert!(!is_borderless_fullscreen_rect(WS_POPUP as i32, true, false, maximized_overhang, monitor));
        assert!(!is_borderless_fullscreen_rect(0x00C0_0000, false, false, full, monitor));
        assert!(!is_borderless_fullscreen_rect(WS_POPUP as i32, false, true, full, monitor));
    }

    #[test]
    fn opaque_pixels_and_bubble_are_clickable_but_sprite_padding_passes_through() {
        let avatar = HitRect { x: 10.0, y: 20.0, width: 4.0, height: 4.0, radius: 0.0 };
        let regions = HitRegions {
            held: false,
            avatar: Some(avatar.clone()),
            sprite: Some(SpriteHitMask { rect: avatar, width: 2, height: 2, pixels: "1000".to_owned() }),
            bubble: Some(HitRect { x: 2.0, y: 2.0, width: 100.0, height: 14.0, radius: 6.0 }),
        };
        assert!(regions.valid());
        assert!(regions.contains(11.0, 21.0));
        assert!(!regions.contains(13.0, 21.0));
        assert!(regions.contains(90.0, 8.0));
        assert!(!regions.contains(2.0, 2.0));
        assert!(!regions.contains(90.0, 90.0));
    }
}
