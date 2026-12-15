// TCS Explorer. A single Win32 window with a local WebView2 surface.
// No local HTTP server, login, installer or JavaScript-to-native bridge.
#define UNICODE
#define _UNICODE
#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#define _WIN32_WINNT 0x0A00
#include <windows.h>
#include <ole2.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <strsafe.h>
#include <WebView2.h>

#define COUNT_OF(a) (sizeof(a)/sizeof((a)[0]))
static HWND window;
static ICoreWebView2Controller *controller;
static ICoreWebView2 *view;
static WCHAR pageUrl[4096];
static const WCHAR title[]=L"TCS Explorer";
static const WCHAR runtimeHelp[]=L"The desktop window could not start.\n\n"
    L"Open TCS-Explorer.html directly in Edge or Chrome to use the model offline. "
    L"The Windows app requires the Microsoft Edge WebView2 Runtime.";

static void report(HWND owner, PCWSTR message, HRESULT status) {
    WCHAR detail[768];
    StringCchPrintfW(detail, COUNT_OF(detail), L"%ls\n\nCode 0x%08lX", message, (unsigned long)status);
    MessageBoxW(owner,detail,title,MB_OK | MB_ICONWARNING);
}
static void fail(HRESULT status) {
    if (!window) return;
    report(window,runtimeHelp,status);
    if (window) PostMessageW(window,WM_CLOSE,0,0);
}
static void fit(void) {
    RECT bounds;
    if (controller && GetClientRect(window,&bounds) && bounds.right && bounds.bottom)
        ICoreWebView2Controller_put_Bounds(controller,bounds);
}
static void focusView(void) {
    if (controller && window==GetForegroundWindow())
        ICoreWebView2Controller_MoveFocus(controller,COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
}

// These small completion handlers have static storage for the lifetime of the STA.
typedef ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler EnvironmentReady;
typedef ICoreWebView2CreateCoreWebView2ControllerCompletedHandler ControllerReady;
static const GUID envID={0x4e8a3389,0xc9d8,0x4bd2,{0xb6,0xb5,0x12,0x4f,0xee,0x6c,0xc1,0x4d}};
static const GUID ctrlID={0x6c4819f3,0xc9b7,0x4260,{0x81,0x27,0xc9,0xf5,0xbd,0xe7,0xf6,0x8c}};
#define HANDLER(T,ID) \
    static ULONG STDMETHODCALLTYPE T##Ref(T *self){(void)self;return 2;} \
    static ULONG STDMETHODCALLTYPE T##Release(T *self){(void)self;return 1;} \
    static HRESULT STDMETHODCALLTYPE T##Query(T *self,REFIID id,void **out){ \
        if (!out) return E_POINTER; \
        *out=NULL; \
        if (!IsEqualIID(id,&IID_IUnknown) && !IsEqualIID(id,&ID)) return E_NOINTERFACE; \
        *out=self; T##Ref(self);return S_OK; \
    }
HANDLER(EnvironmentReady,envID)
HANDLER(ControllerReady,ctrlID)

static HRESULT STDMETHODCALLTYPE attach(ControllerReady *self,HRESULT result,ICoreWebView2Controller *created) {
    (void)self;
    if (!window) return S_OK;
    if (FAILED(result) || !created) { fail(FAILED(result)?result:E_FAIL); return S_OK; }
    controller=created;
    ICoreWebView2Controller_AddRef(controller);
    HRESULT hr=ICoreWebView2Controller_get_CoreWebView2(controller,&view);
    if (FAILED(hr) || !view) { fail(FAILED(hr)?hr:E_FAIL); return S_OK; }
    ICoreWebView2Settings *settings=NULL;
    if (SUCCEEDED(ICoreWebView2_get_Settings(view,&settings)) && settings) {
        ICoreWebView2Settings_put_IsStatusBarEnabled(settings,FALSE);
        ICoreWebView2Settings_put_IsWebMessageEnabled(settings,FALSE);
        ICoreWebView2Settings_put_AreHostObjectsAllowed(settings,FALSE);
        ICoreWebView2Settings_put_AreDefaultContextMenusEnabled(settings,FALSE);
        ICoreWebView2Settings_put_IsZoomControlEnabled(settings,FALSE);
        ICoreWebView2Settings_Release(settings);
    }
    fit();
    ICoreWebView2Controller_put_IsVisible(controller,!IsIconic(window));
    hr=ICoreWebView2_Navigate(view,pageUrl);
    if (FAILED(hr)) fail(hr);
    else focusView();
    return S_OK;
}
static ICoreWebView2CreateCoreWebView2ControllerCompletedHandlerVtbl controllerTable={
    ControllerReadyQuery,ControllerReadyRef,ControllerReadyRelease,attach
};
static ControllerReady onController={&controllerTable};
static HRESULT STDMETHODCALLTYPE start(EnvironmentReady *self,HRESULT result,ICoreWebView2Environment *env) {
    (void)self;
    if (!window) return S_OK;
    if (FAILED(result) || !env) { fail(FAILED(result)?result:E_FAIL); return S_OK; }
    HRESULT hr=ICoreWebView2Environment_CreateCoreWebView2Controller(env,window,&onController);
    if (FAILED(hr)) fail(hr);
    return S_OK;
}
static ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandlerVtbl environmentTable={
    EnvironmentReadyQuery,EnvironmentReadyRef,EnvironmentReadyRelease,start
};
static EnvironmentReady onEnvironment={&environmentTable};

static LRESULT CALLBACK windowProc(HWND hwnd,UINT msg,WPARAM wp,LPARAM lp) {
    switch(msg){
    case WM_SIZE:
        if (controller) {
            ICoreWebView2Controller_put_IsVisible(controller,wp!=SIZE_MINIMIZED);
            if (wp!=SIZE_MINIMIZED) fit();
        }
        return 0;
    case WM_MOVE:
        if(controller) ICoreWebView2Controller_NotifyParentWindowPositionChanged(controller);
        return 0;
    case WM_SETFOCUS:
        focusView();
        return 0;
    case WM_DPICHANGED: {
        const RECT *r=(const RECT*)lp;
        SetWindowPos(hwnd,NULL,r->left,r->top,r->right-r->left,r->bottom-r->top,SWP_NOZORDER|SWP_NOACTIVATE);
        return 0;
    }
    case WM_DESTROY:
        window=NULL;
        if (controller) ICoreWebView2Controller_Close(controller);
        if (view) { ICoreWebView2_Release(view);view=NULL; }
        if (controller) { ICoreWebView2Controller_Release(controller);controller=NULL; }
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hwnd,msg,wp,lp);
}

typedef HRESULT (STDAPICALLTYPE *CreateEnvironment)(PCWSTR,PCWSTR,ICoreWebView2EnvironmentOptions*,EnvironmentReady*);
static int run(HINSTANCE instance,int show) {
    WCHAR folder[1024],model[1100],loaderPath[1100],profile[MAX_PATH];
    DWORD len=GetModuleFileNameW(NULL,folder,COUNT_OF(folder));
    WCHAR *separator;
    if (!len || len>=COUNT_OF(folder) || !(separator=wcsrchr(folder,L'\\'))) return 1;
    *separator=0;
    StringCchPrintfW(model,COUNT_OF(model),L"%ls\\TCS-Explorer.html",folder);
    StringCchPrintfW(loaderPath,COUNT_OF(loaderPath),L"%ls\\WebView2Loader.dll",folder);
    DWORD size=COUNT_OF(pageUrl);
    if (GetFileAttributesW(model)==INVALID_FILE_ATTRIBUTES || FAILED(UrlCreateFromPathW(model,pageUrl,&size,0))) {
        MessageBoxW(NULL,L"Extract all files from the ZIP into one folder before opening TCS Explorer. "
            L"Keep TCS-Explorer.html beside the application.",title,MB_OK|MB_ICONINFORMATION);
        return 1;
    }
    HRESULT hr=SHGetFolderPathW(NULL,CSIDL_LOCAL_APPDATA,NULL,SHGFP_TYPE_CURRENT,profile);
    if (FAILED(hr) || FAILED(StringCchCatW(profile,COUNT_OF(profile),L"\\TCS Explorer\\WebView2"))) {
        report(NULL,L"Could not locate the local app data folder. Open TCS-Explorer.html in your browser.",E_FAIL);
        return 1;
    }
    int created=SHCreateDirectoryExW(NULL,profile,NULL);
    if(created!=ERROR_SUCCESS && created!=ERROR_ALREADY_EXISTS && created!=ERROR_FILE_EXISTS) {
        report(NULL,L"Could not create the local app data folder. Open TCS-Explorer.html in your browser.",HRESULT_FROM_WIN32(created));
        return 1;
    }
    HMODULE loader=LoadLibraryExW(loaderPath,NULL,LOAD_LIBRARY_SEARCH_DLL_LOAD_DIR|LOAD_LIBRARY_SEARCH_SYSTEM32);
    if (!loader) {
        report(NULL,L"Keep WebView2Loader.dll beside the application, or open TCS-Explorer.html in your browser.",HRESULT_FROM_WIN32(GetLastError()));
        return 1;
    }
    CreateEnvironment create=(CreateEnvironment)GetProcAddress(loader,"CreateCoreWebView2EnvironmentWithOptions");
    if (!create) { report(NULL,runtimeHelp,HRESULT_FROM_WIN32(GetLastError())); return 1; }

    WNDCLASSEXW wc={0};
    wc.cbSize=sizeof(wc);
    wc.lpfnWndProc=windowProc;
    wc.hInstance=instance;
    wc.hCursor=LoadCursorW(NULL,IDC_ARROW);
    wc.hIcon=LoadIconW(instance,MAKEINTRESOURCEW(101));
    wc.hIconSm=LoadImageW(instance,MAKEINTRESOURCEW(101),IMAGE_ICON,16,16,LR_SHARED);
    wc.hbrBackground=(HBRUSH)(COLOR_WINDOW+1);
    wc.lpszClassName=L"TCSExplorerWindow";
    if (!RegisterClassExW(&wc)) return 1;
    window=CreateWindowExW(0,wc.lpszClassName,title,WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,
        CW_USEDEFAULT,CW_USEDEFAULT,CW_USEDEFAULT,CW_USEDEFAULT,NULL,NULL,instance,NULL);
    if (!window) {report(NULL,runtimeHelp,HRESULT_FROM_WIN32(GetLastError()));return 1;}
    ShowWindow(window,show==SW_SHOWNORMAL?SW_SHOWMAXIMIZED:show);
    UpdateWindow(window);
    hr=create(NULL,profile,NULL,&onEnvironment);
    if (FAILED(hr)) fail(hr);
    MSG msg;
    while(GetMessageW(&msg,NULL,0,0)>0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }
    return 0;
}
int WINAPI WinMain(HINSTANCE instance,HINSTANCE prev,LPSTR args,int show) {
    (void)prev;(void)args;
    HRESULT hr=CoInitializeEx(NULL,COINIT_APARTMENTTHREADED);
    if(FAILED(hr)){report(NULL,runtimeHelp,hr);return 1;}
    int result=run(instance,show);
    CoUninitialize();
    return result;
}
