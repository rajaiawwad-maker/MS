@echo off
cd /d "%~dp0"
set "ANDROID_HOME=c:\xampp\htdocs\project\_tools\android-sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "JAVA_HOME=c:\xampp\htdocs\project\_tools\jdk17\jdk-17.0.21.1+2"
set "NODE_DIR=c:\xampp\htdocs\project\_tools\node22"
set "PATH=%NODE_DIR%;%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"

rem ---- read current version code (drives versionCode + versionName) ----
set "VCODE="
for /f "usebackq tokens=1,2 delims==" %%a in ("android\app\version.properties") do (
  if /i "%%a"=="VERSION_CODE" set "VCODE=%%b"
)
set "VCODE=%VCODE: =%"
if "%VCODE%"=="" set "VCODE=1"
set "VNAME=1.0.%VCODE%"
set "OUTAPK=AwwadMobile-v%VNAME%-release.apk"

echo === VERSION %VNAME% (code %VCODE%) ===
echo === ENV ===
echo ANDROID_HOME=%ANDROID_HOME%
echo JAVA_HOME=%JAVA_HOME%
echo === java -version ===
java -version
echo === node -v ===
node -v
cd android
echo === gradlew assembleRelease ===
call gradlew.bat assembleRelease --console=plain
set "GRADLE_EXIT=%errorlevel%"
cd ..
echo GRADLE_EXIT=%GRADLE_EXIT%

set "APK_OK=0"
if "%GRADLE_EXIT%"=="0" if exist "android\app\build\outputs\apk\release\app-release.apk" set "APK_OK=1"

if "%APK_OK%"=="1" copy /Y "android\app\build\outputs\apk\release\app-release.apk" "%OUTAPK%" >nul
if "%APK_OK%"=="1" echo APK_COPIED=YES
if "%APK_OK%"=="1" echo APK_FILE=%OUTAPK%
if not "%APK_OK%"=="1" echo APK_COPIED=NO

rem ---- advance version code so the NEXT build installs as a patch ----
if "%APK_OK%"=="1" set /a NEXTCODE=%VCODE%+1
if "%APK_OK%"=="1" > "android\app\version.properties" echo VERSION_CODE=%NEXTCODE%
if "%APK_OK%"=="1" echo NEXT_VERSION_CODE=%NEXTCODE%

echo BUILD_SCRIPT_DONE
