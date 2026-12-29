$ErrorActionPreference='Stop'
New-Item runtime -ItemType Directory -Force | Out-Null
function fetchFile($url,$dest){
 if(!(Test-Path $dest)){curl.exe -fsSL --retry 2 --connect-timeout 15 --max-time 180 $url -o "$dest.part"
 if($LASTEXITCODE){throw $url}
 Move-Item -LiteralPath "$dest.part" -Destination $dest}
}
fetchFile https://registry.npmjs.org/7zip-bin/-/7zip-bin-5.2.0.tgz runtime/bin.tgz

fetchFile https://github.com/electron-userland/electron-builder-binaries/releases/download/nsis-3.0.4.1/nsis-3.0.4.1.7z nsis.7z
fetchFile https://github.com/electron/electron/releases/download/v41.0.0/electron-v41.0.0-win32-x64.zip runtime/electron.zip
if((Get-FileHash runtime/electron.zip).Hash -ne '2E69A07219B05B625B3A2631A3E025F2F7B9DDB7419C49F1A5623D04C0D74D91'){throw 'Electron hash'}
fetchFile https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip runtime/python.zip
$checks=@{'nsis.7z'='9877DF902530F96357D13A7A31AE2B9DF67F48B11FFC9A1700A7C961574EC5FA';'runtime/bin.tgz'='04F9738EE00BE8BE53F5D06254A9E6E4B5117B17F8B74058477D870E62764A7D';'runtime/python.zip'='4ACBED6DD1C744B0376E3B1CF57CE906F9DC9E95E68824584C8099A63025A3C3'}
foreach($entry in $checks.GetEnumerator()){if((Get-FileHash $entry.Key).Hash -ne $entry.Value){throw $entry.Key}}
tar -xf runtime/bin.tgz -C runtime
foreach($name in 'nsis','dev','python'){
 $file=@{nsis='nsis.7z';dev='runtime/electron.zip';python='runtime/python.zip'}[$name]
 ./runtime/package/win/x64/7za.exe x $file "-oruntime/$name" -y | Out-Null
 if($LASTEXITCODE){throw $file}
}
python -m pip install -r requirements.txt --target runtime/python --no-compile --upgrade --only-binary=:all: --index-url https://pypi.org/simple
if($LASTEXITCODE){throw 'pip'}
./runtime/python/python.exe -c "import requests;print(requests.__version__)"
if($LASTEXITCODE){throw 'runtime'}
Copy-Item picker -Destination runtime -Recurse -Force
