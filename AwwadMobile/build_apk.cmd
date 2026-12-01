@echo off
cd /d "%~dp0"
set "ANDROID_HOME=c:\xampp\htdocs\project\_tools\android-sdk"
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"
set "JAVA_HOME=c:\xampp\htdocs\project\_tools\jdk17\jdk-17.0.21.1+2"
set "NODE_DIR=c:\xampp\htdocs\project\_tools\node22"
set "PATH=%NODE_DIR%;%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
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
if exist "android\app\build\outputs\apk\release\app-release.apk" (
  copy /Y "android\app\build\outputs\apk\release\app-release.apk" "AwwadMobile-v1.0-release.apk" >nul
  echo APK_COPIED=YES
) else (
  echo APK_COPIED=NO
)
echo BUILD_SCRIPT_DONE
